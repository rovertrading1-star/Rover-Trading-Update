// ==========================================================
// ROVER TRADING — DASHBOARD ACADEMY EXTENSIONS
// Powers: Video Academy summary card (Learners Portal),
//         Trading Journal tab, JustMarkets Partner tab.
// Loaded after the dashboard's inline script.
// ==========================================================
(function () {
  'use strict';
  var C = window.AcademyCore;
  if (!C) { console.warn('AcademyCore missing'); return; }

  function $(id) { return document.getElementById(id); }
  function pageUser() {
    try {
      if (typeof currentUser !== 'undefined' && currentUser) return currentUser;
    } catch (e) {}
    return C.currentUser();
  }
  function enrolled() { return C.canAccess(pageUser()); }

  // ---------------- Video Academy summary card ----------------
  function renderAcademyCard() {
    var u = pageUser();
    if (!u || !$('academyPctDisplay')) return;
    var stats = C.computeStats(u.id);
    var subs = C.getSubmissionsForUser(u.id);
    var approved = subs.filter(function (s) { return s.status === 'approved'; }).length;
    var pending = subs.filter(function (s) { return s.status === 'pending'; }).length;
    $('academyPctDisplay').textContent = stats.percent + '%';
    if ($('academyBarFill')) $('academyBarFill').style.width = stats.percent + '%';
    if ($('academyLessonsDone')) $('academyLessonsDone').textContent = stats.completed + '/' + stats.total;
    if ($('academyQuizAvg')) $('academyQuizAvg').textContent = stats.quizAvg + '%';
    if ($('academyTasksApproved')) $('academyTasksApproved').textContent = approved + (pending ? ' (+' + pending + ' pending)' : '');
    var next = C.allLessons().find(function (x) {
      var lp = C.getProgress(u.id).lessons[x.lesson.id] || {};
      return !lp.completed;
    });
    var cta = $('academyContinueBtn');
    if (cta) {
      if (next) {
        cta.textContent = 'Continue: ' + next.lesson.title.slice(0, 42) + (next.lesson.title.length > 42 ? '…' : '') + ' →';
        cta.href = 'academy.html?lesson=' + next.lesson.id;
      } else {
        cta.textContent = 'Review the Academy →';
        cta.href = 'academy.html';
      }
    }
  }

  // ---------------- Trading Journal ----------------
  var jrnlShot = null;

  function renderJournal() {
    var u = pageUser();
    if (!u) return;
    var locked = $('journalLockedNotice');
    var content = $('journalContent');
    if (!enrolled()) {
      if (locked) locked.style.display = 'block';
      if (content) content.style.display = 'none';
      return;
    }
    if (locked) locked.style.display = 'none';
    if (content) content.style.display = 'block';

    var entries = C.getJournalForUser(u.id);
    var approved = entries.filter(function (e) { return e.status === 'approved'; });
    var partner = C.getPartnerAccount(u.id);

    // Partner account hint
    var hint = $('journalPartnerHint');
    if (hint) {
      if (!partner) {
        hint.style.display = 'block';
        hint.innerHTML = '🤝 <strong>Register your JustMarkets demo account first.</strong> Link it under the academy partner group in the <a href="dashboard.html?tab=partner" style="color:var(--green);font-weight:700">JustMarkets tab</a> so your reports can be verified.';
      } else if (partner.status !== 'linked') {
        hint.style.display = 'block';
        hint.innerHTML = '⏳ Demo account <strong style="font-family:monospace">' + C.esc(partner.jmLogin) + '</strong> is ' + C.statusBadge(partner.status) + ' — you can already submit weekly reports while verification completes.';
      } else {
        hint.style.display = 'block';
        hint.innerHTML = '✓ Reporting on linked JustMarkets ' + C.esc(partner.platform) + ' demo account <strong style="font-family:monospace;color:var(--green)">' + C.esc(partner.jmLogin) + '</strong> (' + C.esc(partner.jmServer) + ').';
      }
    }

    // Stats
    var latest = approved[approved.length - 1] || entries[entries.length - 1];
    var first = approved[0] || entries[0];
    var growth = (latest && first && first.balance) ? ((latest.balance - first.balance) / first.balance) * 100 : 0;
    var totTrades = 0, totWins = 0;
    entries.forEach(function (e) { totTrades += e.trades || 0; totWins += e.wins || 0; });
    if ($('jrnlStatBalance')) $('jrnlStatBalance').textContent = latest ? C.fmtMoney(latest.balance, '$') : '—';
    if ($('jrnlStatGrowth')) {
      $('jrnlStatGrowth').textContent = (growth >= 0 ? '+' : '') + growth.toFixed(1) + '%';
      $('jrnlStatGrowth').style.color = growth >= 0 ? 'var(--green)' : 'var(--red)';
    }
    if ($('jrnlStatWeeks')) $('jrnlStatWeeks').textContent = entries.length + ' (' + approved.length + ' verified)';
    if ($('jrnlStatWinRate')) $('jrnlStatWinRate').textContent = totTrades ? Math.round((totWins / totTrades) * 100) + '%' : '—';

    drawJournalChart(approved.length ? approved : entries);

    // History table
    var tbody = $('journalHistoryBody');
    if (tbody) {
      if (!entries.length) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:22px;">No weekly reports yet. Submit your first one above — consistency is graded before profitability.</td></tr>';
      } else {
        tbody.innerHTML = entries.slice().reverse().map(function (e) {
          return '<tr>' +
            '<td>' + C.fmtDate(e.weekEnding) + '</td>' +
            '<td style="font-family:monospace">' + C.fmtMoney(e.balance, '$') + '</td>' +
            '<td>' + (e.trades || 0) + '</td>' +
            '<td>' + (e.winRate || 0) + '%</td>' +
            '<td>' + (e.drawdown || 0) + '%</td>' +
            '<td>' + C.statusBadge(e.status) + '</td>' +
            '<td style="max-width:220px;font-size:12px;color:var(--muted)">' + (e.feedback ? C.esc(e.feedback) : '—') + '</td>' +
            '<td>' + (e.screenshot ? '<button class="btn-action btn-outline" style="font-size:11px;padding:5px 10px" onclick="AcademyDashboard.viewShot(\'' + e.id + '\',\'journal\')">View 📸</button>' : '—') + '</td>' +
          '</tr>';
        }).join('');
      }
    }
  }

  function drawJournalChart(entries) {
    var canvas = $('journalChart');
    if (!canvas) return;
    var wrap = canvas.parentElement;
    var dpr = window.devicePixelRatio || 1;
    var w = wrap.clientWidth || 600, h = 240;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!entries.length) {
      ctx.fillStyle = '#94a69a';
      ctx.font = '13px DM Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Your verified equity curve will appear here after your first weekly report.', w / 2, h / 2);
      return;
    }
    var pad = { l: 64, r: 18, t: 18, b: 34 };
    var vals = entries.map(function (e) { return e.balance; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    if (min === max) { min -= 1; max += 1; }
    var span = max - min;
    min -= span * 0.08; max += span * 0.08;
    var X = function (i) { return pad.l + (entries.length === 1 ? (w - pad.l - pad.r) / 2 : (i / (entries.length - 1)) * (w - pad.l - pad.r)); };
    var Y = function (v) { return pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b); };

    // grid + y labels
    ctx.strokeStyle = 'rgba(39,52,46,0.8)'; ctx.fillStyle = '#94a69a'; ctx.font = '10px monospace'; ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var v = min + (g / 4) * (max - min);
      var y = Y(v);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillText('$' + Math.round(v).toLocaleString(), pad.l - 8, y + 3);
    }
    // area fill
    ctx.beginPath();
    entries.forEach(function (e, i) { var x = X(i), y = Y(e.balance); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.lineTo(X(entries.length - 1), h - pad.b); ctx.lineTo(X(0), h - pad.b); ctx.closePath();
    var grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
    grad.addColorStop(0, 'rgba(163,230,53,0.25)'); grad.addColorStop(1, 'rgba(163,230,53,0)');
    ctx.fillStyle = grad; ctx.fill();
    // line
    ctx.beginPath();
    entries.forEach(function (e, i) { var x = X(i), y = Y(e.balance); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2; ctx.stroke();
    // points + x labels
    ctx.textAlign = 'center';
    entries.forEach(function (e, i) {
      var x = X(i), y = Y(e.balance);
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = e.status === 'approved' ? '#a3e635' : '#f59e0b'; ctx.fill();
      if (entries.length <= 10 || i % Math.ceil(entries.length / 10) === 0) {
        ctx.fillStyle = '#94a69a'; ctx.font = '9px monospace';
        var d = new Date(e.weekEnding);
        ctx.fillText((d.getDate() + '/' + (d.getMonth() + 1)), x, h - pad.b + 16);
      }
    });
  }

  function stageJrnlShot(input) {
    var file = input.files && input.files[0];
    if (!file) { jrnlShot = null; $('jrnlShotPreview').innerHTML = ''; return; }
    C.compressImage(file).then(function (dataUrl) {
      jrnlShot = dataUrl;
      $('jrnlShotPreview').innerHTML = '<img src="' + dataUrl + '" style="max-width:240px;border-radius:10px;border:1px solid var(--border);margin-top:10px" alt="Statement screenshot">';
    }).catch(function (e) { input.value = ''; jrnlShot = null; C.toast('error', 'Image error', e.message); });
  }

  function submitJournal() {
    var weekEnding = $('jrnlWeek').value;
    var balance = parseFloat($('jrnlBalance').value);
    var equity = parseFloat($('jrnlEquity').value);
    var trades = parseInt($('jrnlTrades').value, 10);
    var wins = parseInt($('jrnlWins').value, 10);
    var drawdown = parseFloat($('jrnlDrawdown').value) || 0;
    var notes = ($('jrnlNotes').value || '').trim();

    if (!weekEnding) { C.toast('warning', 'Week required', 'Pick the week-ending date for this report.'); return; }
    if (!(balance > 0) || !(equity > 0)) { C.toast('warning', 'Balance & equity required', 'Enter your demo account balance and equity at week end.'); return; }
    if (!(trades >= 0) || !(wins >= 0) || wins > trades) { C.toast('warning', 'Check trade counts', 'Wins cannot exceed total closed trades.'); return; }
    if (!jrnlShot) { C.toast('warning', 'Screenshot required', 'Attach a screenshot of your account history/statement as proof.'); return; }
    if (notes.length < 10) { C.toast('warning', 'Notes required', 'Write a short honest reflection (what worked, what did not).'); return; }

    var u = pageUser();
    var dup = C.getJournalForUser(u.id).find(function (e) { return e.weekEnding === weekEnding; });
    if (dup && !confirm('You already submitted a report for the week ending ' + weekEnding + '. Submit another one anyway?')) return;

    var btn = $('btnSubmitJournal');
    btn.disabled = true; btn.textContent = 'Submitting…';
    C.submitJournalEntry({ weekEnding: weekEnding, balance: balance, equity: equity, trades: trades, wins: wins, drawdown: drawdown, notes: notes, screenshot: jrnlShot })
      .then(function () {
        C.toast('success', 'Weekly report submitted 📈', 'Your instructor will verify it against your demo account.');
        ['jrnlWeek', 'jrnlBalance', 'jrnlEquity', 'jrnlTrades', 'jrnlWins', 'jrnlDrawdown', 'jrnlNotes'].forEach(function (id) { $(id).value = ''; });
        $('jrnlShot').value = ''; $('jrnlShotPreview').innerHTML = ''; jrnlShot = null;
        renderJournal();
      })
      .catch(function (e) { C.toast('error', 'Submission failed', e.message); })
      .finally(function () { btn.disabled = false; btn.textContent = 'Submit weekly report →'; });
  }

  // ---------------- JustMarkets partner tab ----------------
  function renderPartner() {
    var u = pageUser();
    if (!u) return;
    var locked = $('partnerLockedNotice');
    var content = $('partnerContent');
    if (!enrolled()) {
      if (locked) locked.style.display = 'block';
      if (content) content.style.display = 'none';
      return;
    }
    if (locked) locked.style.display = 'none';
    if (content) content.style.display = 'block';

    var settings = C.getSettings();
    var linkBtn = $('jmPartnerLinkBtn');
    var linkWarn = $('jmLinkMissingWarn');
    var codeWrap = $('jmPartnerCodeWrap');
    var link = (settings.partnerLink || '').trim();
    if (link) {
      if (!/^https?:\/\//i.test(link)) link = 'https://' + link;
      linkBtn.href = link;
      linkBtn.style.display = 'inline-block';
      if (linkWarn) linkWarn.style.display = 'none';
      $('jmPartnerLinkBtn').setAttribute('data-link', link);
    } else {
      linkBtn.style.display = 'none';
      if (linkWarn) linkWarn.style.display = 'block';
    }
    if (settings.partnerCode) {
      codeWrap.style.display = 'block';
      $('jmPartnerCodeVal').textContent = settings.partnerCode;
    } else {
      codeWrap.style.display = 'none';
    }

    var acc = C.getPartnerAccount(u.id);
    var statusWrap = $('partnerStatusWrap');
    var formCard = $('partnerFormCard');
    if (acc) {
      statusWrap.style.display = 'block';
      var html = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
        '<div><strong style="font-size:15px;">JustMarkets ' + C.esc(acc.platform) + ' demo • <span style="font-family:monospace;color:var(--green)">' + C.esc(acc.jmLogin) + '</span></strong>' +
        '<div style="font-size:12px;color:var(--muted)">Server: ' + C.esc(acc.jmServer) + ' • Starting balance: ' + C.fmtMoney(acc.startingBalance, acc.currency === 'ZAR' ? 'R' : '$') + ' • Submitted ' + C.fmtDate(acc.submittedAt) + '</div></div>' +
        C.statusBadge(acc.status) + '</div>';
      if (acc.status === 'linked') {
        html += '<div class="feedback-box" style="margin-top:12px;border-left:4px solid var(--green)"><strong style="color:var(--green)">✓ Verified under the Rover Trading partner group.</strong><p style="margin-top:4px;font-size:13px;">Now submit your demo trading progress every week in the <a href="dashboard.html?tab=journal" style="color:var(--green);font-weight:700">Trading Journal tab</a>.</p></div>';
      } else if (acc.status === 'pending') {
        html += '<div style="margin-top:12px;font-size:12.5px;color:var(--muted)">⏳ An administrator is checking that your account appears in the academy\'s JustMarkets Partner Area. This usually completes within 24–48h.</div>';
      } else if (acc.status === 'rejected') {
        html += '<div class="feedback-box" style="margin-top:12px;border-left:4px solid var(--red)"><strong style="color:var(--red)">Not linked yet.</strong><p style="margin-top:4px;font-size:13px;">' + C.esc(acc.feedback || 'Please re-register using the academy partner link and resubmit.') + '</p></div>';
      }
      if (acc.feedback && acc.status === 'linked') {
        html += '<div class="feedback-box" style="margin-top:10px;"><strong style="font-size:12px;color:var(--gold)">INSTRUCTOR NOTE</strong><p style="margin-top:4px;font-size:13px;">' + C.esc(acc.feedback) + '</p></div>';
      }
      statusWrap.innerHTML = html;
      formCard.style.display = acc.status === 'linked' ? 'none' : 'block';
      if (acc.status !== 'linked') {
        $('jmPlatform').value = acc.platform || 'MT5';
        $('jmLogin').value = acc.jmLogin || '';
        $('jmServer').value = acc.jmServer || '';
        $('jmStartBalance').value = acc.startingBalance || '';
        $('jmCurrency').value = acc.currency || 'USD';
        $('partnerFormTitle').textContent = acc.status === 'rejected' ? 'Fix & resubmit your demo account' : 'Update submitted details';
      }
    } else {
      statusWrap.style.display = 'none';
      formCard.style.display = 'block';
      $('partnerFormTitle').textContent = 'Step 3 — Register your demo account with the academy';
    }
  }

  function copyPartnerLink() {
    var btn = $('jmPartnerLinkBtn');
    var link = btn.getAttribute('data-link') || btn.href;
    if (!link) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(function () { C.toast('success', 'Link copied', 'Share it or open it in a new tab.'); });
    }
  }
  function copyPartnerCode() {
    var code = $('jmPartnerCodeVal').textContent;
    if (code && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(function () { C.toast('success', 'Partner code copied', 'Paste it in the "Partner code (optional)" field at JustMarkets registration.'); });
    }
  }

  function submitPartner() {
    var platform = $('jmPlatform').value;
    var jmLogin = ($('jmLogin').value || '').trim();
    var jmServer = ($('jmServer').value || '').trim();
    var startBalance = parseFloat($('jmStartBalance').value);
    var currency = $('jmCurrency').value;
    if (!/^\d{4,12}$/.test(jmLogin)) { C.toast('warning', 'Account number needed', 'Enter your JustMarkets demo account login number (digits only).'); return; }
    if (!jmServer) { C.toast('warning', 'Server needed', 'Enter the demo server name, e.g. JustMarkets-Demo.'); return; }
    if (!(startBalance > 0)) { C.toast('warning', 'Starting balance needed', 'Enter the starting balance of your demo account.'); return; }
    var btn = $('btnSubmitPartner');
    btn.disabled = true; btn.textContent = 'Submitting…';
    C.savePartnerAccount({ platform: platform, jmLogin: jmLogin, jmServer: jmServer, startingBalance: startBalance, currency: currency })
      .then(function () {
        C.toast('success', 'Demo account submitted 🤝', 'An administrator will verify it in the JustMarkets Partner Area and mark it Linked.');
        renderPartner(); renderJournal();
      })
      .catch(function (e) { C.toast('error', 'Submission failed', e.message); })
      .finally(function () { btn.disabled = false; btn.textContent = 'Submit for partner verification →'; });
  }

  // ---------------- shared ----------------
  function viewShot(id, kind) {
    var list = kind === 'journal' ? C.getJournal() : C.getSubmissions();
    var item = list.find(function (x) { return x.id === id; });
    if (item && item.screenshot) {
      var lb = $('academyLightbox');
      if (lb) { $('academyLightboxImg').src = item.screenshot; lb.classList.add('show'); }
      else window.open(item.screenshot, '_blank');
    }
  }

  // Wrap the dashboard's switchTab so new tabs render on activation.
  function install() {
    if (typeof window.switchTab === 'function' && !window.switchTab.__academyWrapped) {
      var orig = window.switchTab;
      var wrapped = function (tabId) {
        orig(tabId);
        if (tabId === 'journal') renderJournal();
        if (tabId === 'partner') renderPartner();
        if (tabId === 'learners') renderAcademyCard();
      };
      wrapped.__academyWrapped = true;
      window.switchTab = wrapped;
    }
    // Render whatever tab is active on load (deep links ran before this script).
    if ($('tab-journal') && $('tab-journal').style.display === 'block') renderJournal();
    if ($('tab-partner') && $('tab-partner').style.display === 'block') renderPartner();
    if ($('tab-learners') && $('tab-learners').style.display === 'block') renderAcademyCard();

    window.addEventListener('roverAcademySync', function () {
      if ($('tab-journal') && $('tab-journal').style.display === 'block') renderJournal();
      if ($('tab-partner') && $('tab-partner').style.display === 'block') renderPartner();
      if ($('tab-learners') && $('tab-learners').style.display === 'block') renderAcademyCard();
    });
    window.addEventListener('roverUsersUpdated', function () {
      renderAcademyCard();
      if ($('tab-journal') && $('tab-journal').style.display === 'block') renderJournal();
      if ($('tab-partner') && $('tab-partner').style.display === 'block') renderPartner();
    });
    window.addEventListener('resize', function () {
      if ($('tab-journal') && $('tab-journal').style.display === 'block') {
        var u = pageUser();
        if (u) {
          var entries = C.getJournalForUser(u.id);
          var approved = entries.filter(function (e) { return e.status === 'approved'; });
          drawJournalChart(approved.length ? approved : entries);
        }
      }
    });
  }

  window.AcademyDashboard = {
    renderAcademyCard: renderAcademyCard,
    renderJournal: renderJournal,
    renderPartner: renderPartner,
    stageJrnlShot: stageJrnlShot,
    submitJournal: submitJournal,
    submitPartner: submitPartner,
    copyPartnerLink: copyPartnerLink,
    copyPartnerCode: copyPartnerCode,
    viewShot: viewShot
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
