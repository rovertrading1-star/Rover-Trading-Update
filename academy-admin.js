// ==========================================================
// ROVER TRADING — ADMIN ACADEMY EXTENSIONS
// Powers: Video Course Manager, Tasks & Journal Review,
//         JustMarkets partner settings + verification,
//         Academy progress overview (Progress tab).
// Loaded after the admin page's inline script.
// ==========================================================
(function () {
  'use strict';
  var C = window.AcademyCore;
  if (!C) { console.warn('AcademyCore missing'); return; }

  function $(id) { return document.getElementById(id); }

  // ===================== COURSE MANAGER =====================
  var editingLessonId = null;
  var editQuiz = [];

  function videoBadge(l) {
    if (!l.videoType || l.videoType === 'none') return '<span class="badge badge-warn">No video</span>';
    if (l.videoType === 'firestore') return '<span class="badge badge-ok">Firestore Synced</span>';
    if (l.videoType === 'storage') return '<span class="badge badge-ok">Cloud Video</span>';
    if (l.videoType === 'youtube') return '<span class="badge badge-ok">YouTube</span>';
    if (l.videoType === 'url') return '<span class="badge badge-ok">Video URL</span>';
    if (l.videoType === 'local') return '<span class="badge badge-warn">Device Only</span>';
    return '';
  }

  function renderStorageNote() {
    var el = $('courseStorageNote');
    if (!el) return;
    el.innerHTML = '<strong style="color:var(--white)">Firestore Video Sync:</strong> Uploaded lesson videos (up to 50 MB) sync directly to Cloud Firestore for cross-device playback by paid students. You can also link YouTube or direct MP4 URLs per lesson.';
  }

  function renderCourseManager() {
    renderStorageNote();
    var wrap = $('courseManagerWrap');
    if (!wrap) return;
    var curr = C.getCurriculum();
    var ws = $('courseWorkspace');
    if (ws) ws.classList.toggle('editor-open', !!editingLessonId);

    wrap.innerHTML = curr.chapters.map(function (ch, chIdx) {
      var uploadedInCh = ch.lessons.filter(function (l) { return l.videoType && l.videoType !== 'none'; }).length;
      var hasActive = ch.lessons.some(function (l) { return l.id === editingLessonId; });
      var isOpen = hasActive || chIdx === 0;
      var rows = ch.lessons.map(function (l, idx) {
        var editingCls = l.id === editingLessonId ? ' is-editing' : '';
        return '<div class="course-lesson-row' + editingCls + '">' +
          '<div style="flex:1;min-width:190px;">' +
            '<div style="font-size:13px;font-weight:600;color:var(--white);"><span class="tabular" style="color:var(--green);margin-right:6px;">' + (idx + 1) + '.</span>' + C.esc(l.title) + '</div>' +
            '<div style="font-size:11.5px;color:var(--muted);margin-top:2px;">' + (l.duration || '—') + ' min · ' + ((l.quiz || []).length) + ' quiz questions · Task: ' + C.esc((l.task && l.task.title) || 'None') + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-shrink:0;">' +
            videoBadge(l) +
            '<button class="btn-action btn-outline" style="font-size:11.5px;padding:5px 10px;" onclick="AcademyAdmin.openEditor(\'' + l.id + '\')">' + (l.id === editingLessonId ? 'Editing' : 'Edit') + '</button>' +
          '</div>' +
        '</div>';
      }).join('');
      return '<details class="course-chapter-block"' + (isOpen ? ' open' : '') + '>' +
        '<summary class="course-chapter-summary">' +
          '<span>Chapter ' + String(ch.number).padStart(2, '0') + ' — ' + C.esc(ch.title) + '</span>' +
          '<span class="course-chapter-meta">' + uploadedInCh + '/' + ch.lessons.length + ' videos</span>' +
        '</summary>' +
        '<div>' + rows + '</div>' +
      '</details>';
    }).join('');
    if (typeof window.updateAdminOverview === 'function') window.updateAdminOverview();
  }

  function openEditor(lessonId) {
    var found = C.getLesson(lessonId);
    if (!found) return;
    editingLessonId = lessonId;
    var l = found.lesson;
    $('editorLessonName').textContent = l.title;
    $('edTitle').value = l.title || '';
    $('edDuration').value = l.duration || 10;
    $('edSummary').value = l.summary || '';
    $('edNotes').value = l.notes || '';
    $('edVideoUrl').value = (l.videoType === 'url' || l.videoType === 'youtube') ? (l.videoUrl || '') : '';
    $('edVideoFile').value = '';
    $('edUploadProgressWrap').style.display = 'none';
    if ($('edRemoveConfirmBar')) $('edRemoveConfirmBar').style.display = 'none';
    renderEditorVideoStatus();
    editQuiz = JSON.parse(JSON.stringify(l.quiz || []));
    renderQuizEditor();
    $('edTaskTitle').value = (l.task && l.task.title) || '';
    $('edTaskInstructions').value = (l.task && l.task.instructions) || '';
    $('edTaskShot').checked = !!(l.task && l.task.requireScreenshot);
    $('lessonEditorPanel').style.display = 'block';
    renderCourseManager();
    if (window.innerWidth < 1120) {
      $('lessonEditorPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderEditorVideoStatus() {
    var found = C.getLesson(editingLessonId);
    var l = found && found.lesson;
    var el = $('edVideoStatus');
    var rmBtn = $('btnRemoveVideo');
    var bar = $('edRemoveConfirmBar');
    if (!l) {
      if (el) el.innerHTML = '';
      if (rmBtn) rmBtn.disabled = true;
      if (bar) bar.style.display = 'none';
      return;
    }
    var hasVideo = !!(l.videoType && l.videoType !== 'none');
    if (rmBtn) rmBtn.disabled = !hasVideo;
    if (!hasVideo && bar) bar.style.display = 'none';
    if (!hasVideo) {
      el.innerHTML = 'Current: <strong style="color:var(--warn)">No video</strong> — students see the upcoming placeholder.';
    } else if (l.videoType === 'local') {
      el.innerHTML = 'Current: <strong style="color:var(--warn)">' + C.esc(l.videoName || 'video') + '</strong> stored on this device only (' + fmtSize(l.videoSize) + '). Re-upload while online to sync to Firestore.';
    } else if (l.videoType === 'firestore') {
      el.innerHTML = 'Current: <strong style="color:var(--green)">' + C.esc(l.videoName || 'video') + '</strong> (synced to Firestore' + (l.videoSize ? ', ' + fmtSize(l.videoSize) : '') + ') — visible to all paid students.';
    } else {
      el.innerHTML = 'Current: <strong style="color:var(--green)">' + C.esc(l.videoName || l.videoUrl || 'video') + '</strong> (' + l.videoType + (l.videoSize ? ', ' + fmtSize(l.videoSize) : '') + ') — visible to all paid students.';
    }
  }

  function fmtSize(bytes) {
    if (!bytes) return '';
    if (bytes > 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.round(bytes / 1024) + ' KB';
  }

  function closeEditor() {
    editingLessonId = null;
    if ($('edRemoveConfirmBar')) $('edRemoveConfirmBar').style.display = 'none';
    $('lessonEditorPanel').style.display = 'none';
    renderCourseManager();
  }

  function uploadVideo() {
    if (!editingLessonId) return;
    var file = $('edVideoFile').files && $('edVideoFile').files[0];
    if (!file) { C.toast('warning', 'Choose a video file', 'Select an MP4/WebM file first.'); return; }
    var btn = $('btnUploadVideo');
    btn.disabled = true; btn.textContent = 'Syncing to Firestore…';
    $('edUploadProgressWrap').style.display = 'block';
    $('edUploadBar').style.width = '0%';
    $('edUploadPct').textContent = '0%';
    var lessonId = editingLessonId;
    var oldLesson = (C.getLesson(lessonId) || {}).lesson;
    C.uploadLessonVideo(file, lessonId, function (p) {
      var pct = Math.round(p * 100);
      $('edUploadBar').style.width = pct + '%';
      $('edUploadPct').textContent = pct + '%';
    }).then(function (meta) {
      return C.updateLesson(lessonId, meta).then(function () {
        if (oldLesson && oldLesson.videoType && oldLesson.videoType !== 'none' &&
            (oldLesson.videoDocId !== meta.videoDocId || oldLesson.videoPath !== meta.videoPath || oldLesson.videoKey !== meta.videoKey)) {
          return C.removeLessonVideo(oldLesson);
        }
      });
    }).then(function () {
      if (meta_isLocal(lessonId)) {
        C.toast('warning', 'Stored offline on this device', 'Could not reach Firestore. Re-upload when connected to sync across all devices.');
      } else if (C._lastCloudSynced === false) {
        C.toast('warning', 'Video uploaded — sync incomplete', C._lastCloudError || 'Could not update curriculum in Firestore.');
      } else {
        C.toast('success', 'Video synced to Firestore', 'All paid students can now stream this lesson.');
      }
      renderEditorVideoStatus();
      renderCourseManager();
    }).catch(function (e) {
      C.toast('error', 'Upload failed', e.message || 'Could not store that video.');
    }).finally(function () {
      btn.disabled = false; btn.textContent = 'Upload Video';
    });
  }

  function meta_isLocal(lessonId) {
    var f = C.getLesson(lessonId);
    return f && f.lesson.videoType === 'local';
  }

  function removeVideo() {
    if (!editingLessonId) return;
    var found = C.getLesson(editingLessonId);
    if (!found || !found.lesson.videoType || found.lesson.videoType === 'none') {
      C.toast('info', 'No video to remove', 'This lesson has no video yet.');
      return;
    }
    var bar = $('edRemoveConfirmBar');
    if (bar) {
      bar.style.display = 'flex';
      var confirmBtn = $('btnConfirmRemoveVideo');
      if (confirmBtn) confirmBtn.focus();
    } else {
      confirmRemoveVideo();
    }
  }

  function cancelRemoveVideo() {
    var bar = $('edRemoveConfirmBar');
    if (bar) bar.style.display = 'none';
  }

  function confirmRemoveVideo() {
    if (!editingLessonId) return;
    var found = C.getLesson(editingLessonId);
    if (!found || !found.lesson.videoType || found.lesson.videoType === 'none') {
      cancelRemoveVideo();
      C.toast('info', 'No video to remove', 'This lesson has no video yet.');
      return;
    }
    var lessonId = editingLessonId;
    var oldLesson = Object.assign({}, found.lesson);
    var rmBtn = $('btnRemoveVideo');
    var confirmBtn = $('btnConfirmRemoveVideo');
    if (rmBtn) { rmBtn.disabled = true; rmBtn.textContent = 'Removing…'; }
    if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = 'Removing…'; }

    C.updateLesson(lessonId, {
      videoType: 'none',
      videoUrl: '',
      videoPath: '',
      videoKey: '',
      videoDocId: '',
      videoName: '',
      videoSize: 0,
      videoMimeType: '',
      videoChunkCount: 0,
      videoRemoved: true,
      videoUpdatedAt: new Date().toISOString()
    }).then(function () {
      return C.removeLessonVideo(oldLesson);
    }).then(function () {
      if ($('edVideoFile')) $('edVideoFile').value = '';
      if ($('edVideoUrl')) $('edVideoUrl').value = '';
      if ($('edUploadProgressWrap')) $('edUploadProgressWrap').style.display = 'none';
      cancelRemoveVideo();
      if (C._lastCloudSynced) {
        C.toast('success', 'Video removed & synced', 'Lesson updated in Firestore and students now see the placeholder.');
      } else {
        C.toast('warning', 'Removed locally only', C._lastCloudError || 'Could not sync removal to Firestore right now. Check connection or Firestore daily write quota.');
      }
      renderEditorVideoStatus();
      renderCourseManager();
    }).catch(function (e) {
      C.toast('error', 'Remove failed', (e && e.message) || 'Could not update lesson video.');
    }).finally(function () {
      if (rmBtn) rmBtn.textContent = 'Remove Video';
      if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = 'Yes, Remove Video'; }
    });
  }

  function saveVideoUrl() {
    if (!editingLessonId) return;
    var url = ($('edVideoUrl').value || '').trim();
    if (!url) { C.toast('warning', 'Paste a URL', 'Enter a direct video URL or a YouTube link.'); return; }
    var isYt = !!C.youtubeId(url);
    var lessonId = editingLessonId;
    var found = C.getLesson(lessonId);
    var oldLesson = found && Object.assign({}, found.lesson);
    C.updateLesson(lessonId, {
      videoType: isYt ? 'youtube' : 'url',
      videoUrl: url,
      videoKey: '',
      videoPath: '',
      videoDocId: '',
      videoName: isYt ? 'YouTube video' : url,
      videoSize: 0,
      videoMimeType: '',
      videoChunkCount: 0,
      videoRemoved: false,
      videoUpdatedAt: new Date().toISOString()
    }).then(function () {
      if (oldLesson) return C.removeLessonVideo(oldLesson);
    }).then(function () {
      if (C._lastCloudSynced) {
        C.toast('success', 'Video saved & synced', isYt ? 'YouTube embed synced for this lesson.' : 'Direct video URL synced to Firestore.');
      } else {
        C.toast('warning', 'Saved locally only', C._lastCloudError || 'Could not sync video URL to Firestore right now.');
      }
      renderEditorVideoStatus();
      renderCourseManager();
    }).catch(function (e) {
      C.toast('error', 'Save failed', (e && e.message) || 'Could not save video URL.');
    });
  }

  // ---- quiz editor ----
  function renderQuizEditor() {
    var wrap = $('edQuizWrap');
    if (!editQuiz.length) {
      wrap.innerHTML = '<p style="font-size:12.5px;color:var(--muted);">No questions yet — add at least 3 for a solid knowledge check.</p>';
      return;
    }
    wrap.innerHTML = editQuiz.map(function (q, qi) {
      var opts = (q.options || ['', '', '', '']).map(function (opt, oi) {
        return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">' +
          '<input type="radio" name="correct_' + qi + '" ' + (q.answer === oi ? 'checked' : '') + ' style="accent-color:var(--green)" title="Mark as correct answer" onchange="AcademyAdmin.setCorrect(' + qi + ',' + oi + ')">' +
          '<input type="text" class="form-control" value="' + C.esc(opt) + '" placeholder="Option ' + (oi + 1) + '" oninput="AcademyAdmin.setOption(' + qi + ',' + oi + ',this.value)">' +
        '</div>';
      }).join('');
      return '<div style="background:var(--card-2);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:8px;">' +
        '<strong style="font-size:12.5px;color:var(--green);">Question ' + (qi + 1) + ' (radio = correct answer)</strong>' +
        '<button class="btn-action btn-decline" style="font-size:11px;padding:4px 10px;" onclick="AcademyAdmin.removeQuestion(' + qi + ')">Remove</button></div>' +
        '<input type="text" class="form-control" style="margin-bottom:8px;" value="' + C.esc(q.q || '') + '" placeholder="Question text" oninput="AcademyAdmin.setQuestion(' + qi + ',this.value)">' +
        opts +
        '<input type="text" class="form-control" style="margin-top:6px;" value="' + C.esc(q.explain || '') + '" placeholder="Explanation shown after grading" oninput="AcademyAdmin.setExplain(' + qi + ',this.value)">' +
      '</div>';
    }).join('');
  }
  function setQuestion(qi, v) { editQuiz[qi].q = v; }
  function setOption(qi, oi, v) { editQuiz[qi].options[oi] = v; }
  function setCorrect(qi, oi) { editQuiz[qi].answer = oi; }
  function setExplain(qi, v) { editQuiz[qi].explain = v; }
  function addQuizQuestion() {
    editQuiz.push({ q: '', options: ['', '', '', ''], answer: 0, explain: '' });
    renderQuizEditor();
  }
  function removeQuestion(qi) {
    editQuiz.splice(qi, 1);
    renderQuizEditor();
  }

  function saveLesson() {
    if (!editingLessonId) return;
    var title = ($('edTitle').value || '').trim();
    if (!title) { C.toast('warning', 'Title required', 'Give the lesson a title.'); return; }
    var quiz = editQuiz.filter(function (q) { return q.q && q.q.trim() && q.options.every(function (o) { return o && o.trim(); }); });
    if (editQuiz.length && quiz.length !== editQuiz.length) {
      C.toast('warning', 'Incomplete questions skipped', 'Questions need text and all 4 options filled in.');
    }
    var patch = {
      title: title,
      duration: parseInt($('edDuration').value, 10) || 10,
      summary: ($('edSummary').value || '').trim(),
      notes: $('edNotes').value || '',
      quiz: quiz,
      task: {
        title: ($('edTaskTitle').value || '').trim(),
        instructions: ($('edTaskInstructions').value || '').trim(),
        requireScreenshot: $('edTaskShot').checked
      }
    };
    var btn = $('btnSaveLesson');
    btn.disabled = true; btn.textContent = 'Saving…';
    C.updateLesson(editingLessonId, patch).then(function () {
      if (C._lastCloudSynced) {
        C.toast('success', 'Lesson saved & synced', 'Changes are live in the student Video Academy.');
      } else {
        C.toast('warning', 'Saved locally only', C._lastCloudError || 'Could not sync lesson changes to Firestore right now.');
      }
      renderCourseManager();
      $('editorLessonName').textContent = title;
    }).catch(function (e) {
      C.toast('error', 'Save failed', (e && e.message) || 'Could not save lesson.');
    }).finally(function () {
      btn.disabled = false; btn.textContent = 'Save & Publish Lesson';
    });
  }

  function resetCurriculum() {
    var bar = $('resetCurriculumConfirmBar');
    if (bar) {
      bar.style.display = 'flex';
      var btn = $('btnConfirmResetCurriculum');
      if (btn) btn.focus();
    } else {
      confirmResetCurriculum();
    }
  }

  function cancelResetCurriculum() {
    var bar = $('resetCurriculumConfirmBar');
    if (bar) bar.style.display = 'none';
  }

  function confirmResetCurriculum() {
    var btn = $('btnConfirmResetCurriculum');
    if (btn) { btn.disabled = true; btn.textContent = 'Resetting…'; }
    C.resetCurriculum().then(function () {
      cancelResetCurriculum();
      if (C._lastCloudSynced) {
        C.toast('success', 'Curriculum reset & synced', 'The default 25-lesson course has been restored in Firestore.');
      } else {
        C.toast('warning', 'Reset locally only', C._lastCloudError || 'Could not sync curriculum reset to Firestore right now.');
      }
      closeEditor();
      renderCourseManager();
    }).catch(function (e) {
      C.toast('error', 'Reset failed', (e && e.message) || 'Could not reset curriculum.');
    }).finally(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'Yes, Reset Curriculum'; }
    });
  }

  // ===================== SUBMISSIONS REVIEW =====================
  function pendingCount() {
    var t = C.getSubmissions().filter(function (s) { return s.status === 'pending'; }).length;
    var j = C.getJournal().filter(function (s) { return s.status === 'pending'; }).length;
    return t + j;
  }
  function updatePendingBadge() {
    var el = $('countPendingSubmissions');
    if (el) el.textContent = pendingCount();
    if (typeof window.updateAdminOverview === 'function') window.updateAdminOverview();
  }

  function adminStatusTag(status) {
    var map = {
      pending: { label: 'Pending', cls: 'badge-warn' },
      approved: { label: 'Approved', cls: 'badge-ok' },
      linked: { label: 'Linked', cls: 'badge-ok' },
      revision: { label: 'Needs Revision', cls: 'badge-red' },
      rejected: { label: 'Rejected', cls: 'badge-red' }
    };
    var m = map[status] || map.pending;
    return '<span class="badge ' + m.cls + '">' + m.label + '</span>';
  }

  function renderSubmissions() {
    updatePendingBadge();
    var wrap = $('submissionsWrap');
    if (!wrap) return;
    var kind = $('subFilterKind').value;
    var status = $('subFilterStatus').value;

    var items = [];
    if (kind === 'all' || kind === 'task') {
      C.getSubmissions().forEach(function (s) { items.push({ kind: 'task', data: s }); });
    }
    if (kind === 'all' || kind === 'journal') {
      C.getJournal().forEach(function (j) { items.push({ kind: 'journal', data: j }); });
    }
    if (status !== 'all') items = items.filter(function (it) { return it.data.status === status; });
    items.sort(function (a, b) { return (b.data.submittedAt || '').localeCompare(a.data.submittedAt || ''); });

    if (!items.length) {
      wrap.innerHTML = '<p style="color:var(--muted);font-size:13px;text-align:center;padding:30px;">No submissions match this filter.</p>';
      return;
    }

    wrap.innerHTML = items.map(function (it) {
      var d = it.data;
      var head = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">' +
        '<div><strong style="font-size:14px;color:var(--white);">' + C.esc(d.studentName || 'Student') + '</strong>' +
        '<span class="mono" style="font-size:11.5px;color:var(--green);margin-left:8px;">' + C.esc(d.accountNumber || '') + '</span>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:2px;">' +
        (it.kind === 'task' ? 'Task · Ch. ' + d.chapterNumber + ' · ' + C.esc(d.lessonTitle || '') : 'Journal · Week ending ' + C.fmtDate(d.weekEnding)) +
        ' · Submitted ' + C.fmtDate(d.submittedAt) + '</div></div>' +
        '<div style="display:flex;gap:8px;align-items:center;"><span class="badge ' + (it.kind === 'task' ? 'badge-blue' : 'badge-ok') + '">' + (it.kind === 'task' ? 'Task' : 'Journal') + '</span>' + adminStatusTag(d.status) + '</div></div>';

      var body = '';
      if (it.kind === 'journal') {
        body += '<div class="submission-stats">' +
          stat('Balance', C.fmtMoney(d.balance, '$')) + stat('Equity', C.fmtMoney(d.equity, '$')) +
          stat('Trades', d.trades) + stat('Win rate', (d.winRate || 0) + '%') + stat('Max DD', (d.drawdown || 0) + '%') + '</div>';
      }
      body += '<div class="submission-body-box">' + C.esc(it.kind === 'task' ? d.text : d.notes) + '</div>';
      if (d.screenshot) {
        body += '<img src="' + d.screenshot + '" style="max-width:220px;border-radius:8px;border:1px solid var(--border);margin-top:10px;cursor:zoom-in;" onclick="AcademyAdmin.viewShot(this.src)" alt="Submission proof">';
      }
      if (d.feedback) {
        body += '<div style="margin-top:10px;font-size:12px;color:var(--muted);">Previous feedback: <span style="color:var(--white)">' + C.esc(d.feedback) + '</span></div>';
      }

      var actions = '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center;">' +
        '<input type="text" class="form-control" style="flex:1;min-width:220px;" id="fb_' + d.id + '" placeholder="Feedback for student (required for revision)">' +
        '<button class="btn-action btn-accept" onclick="AcademyAdmin.review(\'' + d.id + '\',\'' + it.kind + '\',\'approved\')">Approve</button>' +
        '<button class="btn-action btn-decline" onclick="AcademyAdmin.review(\'' + d.id + '\',\'' + it.kind + '\',\'revision\')">Request Revision</button>' +
      '</div>';

      return '<div class="submission-item">' + head + body + actions + '</div>';
    }).join('');
  }

  function stat(label, val) {
    return '<div class="submission-stat-cell"><div style="font-size:11px;color:var(--muted);">' + label + '</div><div class="tabular" style="font-size:14px;font-weight:700;color:var(--white);">' + val + '</div></div>';
  }

  function review(id, kind, status) {
    var fb = ($('fb_' + id) && $('fb_' + id).value || '').trim();
    if (status === 'revision' && !fb) {
      C.toast('warning', 'Feedback required', 'Tell the student what to fix before requesting a revision.');
      return;
    }
    var p = kind === 'task' ? C.reviewSubmission(id, status, fb) : C.reviewJournalEntry(id, status, fb);
    p.then(function () {
      C.toast('success', status === 'approved' ? 'Approved' : 'Revision requested', 'The student sees your decision and feedback immediately.');
      renderSubmissions();
      renderAcademyProgress();
    });
  }

  function viewShot(src) {
    $('adminShotLightboxImg').src = src;
    $('adminShotLightbox').style.display = 'flex';
  }

  // ===================== JUSTMARKETS ADMIN =====================
  function renderJm() {
    var s = C.getSettings();
    if ($('jmSetLink')) $('jmSetLink').value = s.partnerLink || '';
    if ($('jmSetCode')) $('jmSetCode').value = s.partnerCode || '';
    var test = $('jmSetTestLink');
    if (test) {
      var link = (s.partnerLink || '').trim();
      if (link) { test.href = /^https?:\/\//i.test(link) ? link : 'https://' + link; test.style.display = 'inline-flex'; }
      else test.style.display = 'none';
    }

    var tbody = $('jmAccountsTableBody');
    if (!tbody) return;
    var map = C.getPartnerAccounts();
    var list = Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return (b.submittedAt || '').localeCompare(a.submittedAt || ''); });
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:22px;">No demo accounts submitted yet. Students register theirs in Dashboard → JustMarkets.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(function (a) {
      var actions = a.status === 'linked'
        ? '<button class="btn-action btn-decline" style="font-size:11.5px;padding:4px 9px;" onclick="AcademyAdmin.reviewPartner(\'' + a.userId + '\',\'rejected\')">Unlink</button>'
        : '<input type="text" class="form-control" style="width:140px;font-size:11.5px;padding:5px 8px;" id="jmfb_' + a.userId + '" placeholder="Note (optional)">' +
          '<button class="btn-action btn-accept" style="font-size:11.5px;padding:4px 9px;" onclick="AcademyAdmin.reviewPartner(\'' + a.userId + '\',\'linked\')">Mark Linked</button>' +
          '<button class="btn-action btn-decline" style="font-size:11.5px;padding:4px 9px;" onclick="AcademyAdmin.reviewPartner(\'' + a.userId + '\',\'rejected\')">Reject</button>';
      return '<tr>' +
        '<td><strong>' + C.esc(a.studentName || '') + '</strong><div class="mono" style="font-size:11px;color:var(--green)">' + C.esc(a.roverAccount || '') + '</div></td>' +
        '<td>' + C.esc(a.platform || '') + ' · <span class="mono">' + C.esc(a.jmLogin || '') + '</span></td>' +
        '<td style="font-size:12px;">' + C.esc(a.jmServer || '') + '</td>' +
        '<td class="tabular">' + C.fmtMoney(a.startingBalance, a.currency === 'ZAR' ? 'R' : '$') + '</td>' +
        '<td class="tabular" style="font-size:12px;">' + C.fmtDate(a.submittedAt) + '</td>' +
        '<td>' + adminStatusTag(a.status) + '</td>' +
        '<td><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' + actions + '</div></td>' +
      '</tr>';
    }).join('');
  }

  function saveJmSettings() {
    var link = ($('jmSetLink').value || '').trim();
    var code = ($('jmSetCode').value || '').trim();
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    C.saveSettings({ partnerLink: link, partnerCode: code }).then(function () {
      C.toast('success', 'Partner settings saved', 'Students now see your link in Dashboard → JustMarkets.');
      renderJm();
    });
  }

  function reviewPartner(userId, status) {
    var fb = ($('jmfb_' + userId) && $('jmfb_' + userId).value || '').trim();
    if (status === 'rejected' && !fb) {
      fb = prompt('Reason for rejection / unlinking (shown to the student):', 'Account not found under the academy partner group. Please re-register using the academy link.') || '';
      if (!fb) return;
    }
    C.reviewPartnerAccount(userId, status, fb).then(function () {
      C.toast('success', status === 'linked' ? 'Student linked' : 'Status updated', 'The student sees the new status immediately.');
      renderJm();
      renderAcademyProgress();
    });
  }

  // ===================== ACADEMY PROGRESS OVERVIEW =====================
  function renderAcademyProgress() {
    var tbody = $('academyProgressTableBody');
    if (!tbody) return;
    var users = (window.RoverStore ? window.RoverStore.getUsers() : []).filter(function (u) { return u.role !== 'admin'; });
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:22px;">No students registered yet.</td></tr>';
      return;
    }
    var partners = C.getPartnerAccounts();
    tbody.innerHTML = users.map(function (u) {
      var stats = C.computeStats(u.id);
      var subs = C.getSubmissionsForUser(u.id);
      var approvedTasks = subs.filter(function (s) { return s.status === 'approved'; }).length;
      var pendingTasks = subs.filter(function (s) { return s.status === 'pending'; }).length;
      var journal = C.getJournalForUser(u.id);
      var verifiedWeeks = journal.filter(function (j) { return j.status === 'approved'; }).length;
      var pa = partners[u.id];
      var last = C.getProgress(u.id).updatedAt;
      subs.forEach(function (s) { if ((s.submittedAt || '') > (last || '')) last = s.submittedAt; });
      journal.forEach(function (j) { if ((j.submittedAt || '') > (last || '')) last = j.submittedAt; });
      var pctColor = stats.percent >= 75 ? 'var(--green)' : (stats.percent >= 40 ? 'var(--warn)' : 'var(--muted)');
      return '<tr>' +
        '<td><strong>' + C.esc((u.firstName || '') + ' ' + (u.lastName || '')) + '</strong><div class="mono" style="font-size:11px;color:var(--green)">' + C.esc(u.accountNumber || '') + '</div></td>' +
        '<td class="tabular"><strong style="color:' + pctColor + '">' + stats.percent + '%</strong><div style="height:5px;width:80px;background:var(--card-2);border-radius:3px;margin-top:4px;"><div style="height:100%;width:' + stats.percent + '%;background:var(--green);border-radius:3px;"></div></div></td>' +
        '<td class="tabular">' + stats.completed + '/' + stats.total + '</td>' +
        '<td class="tabular">' + stats.quizAvg + '%</td>' +
        '<td class="tabular">' + approvedTasks + (pendingTasks ? ' <span style="color:var(--warn);font-size:11px;">(+' + pendingTasks + ' pending)</span>' : '') + '</td>' +
        '<td class="tabular">' + journal.length + ' <span style="color:var(--muted);font-size:11px;">(' + verifiedWeeks + ' verified)</span></td>' +
        '<td>' + (pa ? adminStatusTag(pa.status) : '<span class="badge">Not registered</span>') + '</td>' +
        '<td class="tabular" style="font-size:12px;color:var(--muted);">' + (last ? C.fmtDate(last) : '—') + '</td>' +
      '</tr>';
    }).join('');
  }

  // ===================== WIRING =====================
  function renderActive() {
    if ($('adminTab-course') && $('adminTab-course').style.display === 'block') renderCourseManager();
    if ($('adminTab-submissions') && $('adminTab-submissions').style.display === 'block') renderSubmissions();
    if ($('adminTab-jm') && $('adminTab-jm').style.display === 'block') renderJm();
    if ($('adminTab-progress') && $('adminTab-progress').style.display === 'block') renderAcademyProgress();
    updatePendingBadge();
  }

  function install() {
    if (typeof window.switchAdminTab === 'function' && !window.switchAdminTab.__academyWrapped) {
      var orig = window.switchAdminTab;
      var wrapped = function (tabId) {
        orig(tabId);
        if (tabId === 'course') renderCourseManager();
        if (tabId === 'submissions') renderSubmissions();
        if (tabId === 'jm') renderJm();
        if (tabId === 'progress') renderAcademyProgress();
      };
      wrapped.__academyWrapped = true;
      window.switchAdminTab = wrapped;
    }
    renderActive();
    window.addEventListener('roverAcademySync', renderActive);
    window.addEventListener('roverUsersUpdated', function () {
      if ($('adminTab-progress') && $('adminTab-progress').style.display === 'block') renderAcademyProgress();
    });
  }

  window.AcademyAdmin = {
    renderCourseManager: renderCourseManager,
    openEditor: openEditor,
    closeEditor: closeEditor,
    uploadVideo: uploadVideo,
    removeVideo: removeVideo,
    confirmRemoveVideo: confirmRemoveVideo,
    cancelRemoveVideo: cancelRemoveVideo,
    saveVideoUrl: saveVideoUrl,
    saveLesson: saveLesson,
    resetCurriculum: resetCurriculum,
    confirmResetCurriculum: confirmResetCurriculum,
    cancelResetCurriculum: cancelResetCurriculum,
    setQuestion: setQuestion,
    setOption: setOption,
    setCorrect: setCorrect,
    setExplain: setExplain,
    addQuizQuestion: addQuizQuestion,
    removeQuestion: removeQuestion,
    renderSubmissions: renderSubmissions,
    review: review,
    viewShot: viewShot,
    renderJm: renderJm,
    saveJmSettings: saveJmSettings,
    reviewPartner: reviewPartner,
    renderAcademyProgress: renderAcademyProgress
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
