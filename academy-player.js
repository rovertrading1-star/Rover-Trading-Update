// ==========================================================
// ROVER TRADING — VIDEO ACADEMY PLAYER (academy.html logic)
// ==========================================================
(function () {
  'use strict';
  var C = window.AcademyCore;

  var state = {
    user: null,
    lessonId: null,
    expanded: {},      // chapterId -> bool
    quizAnswers: {},   // questionIndex -> optionIndex (current attempt)
    quizSubmitted: false,
    videoObjectUrl: null,
    currentVideoSig: null,
    watchHandler: null
  };

  function videoSig(lesson) {
    if (!lesson) return '';
    return [lesson.id, lesson.videoType || 'none', lesson.videoUrl || '', lesson.videoDocId || '', lesson.videoKey || '', lesson.videoChunkCount || 0, lesson.videoUpdatedAt || ''].join('|');
  }

  function $(id) { return document.getElementById(id); }

  // ---------------- boot ----------------
  function init() {
    state.user = C.currentUser();
    if (!state.user) {
      // Same demo-friendly fallback as dashboard.html (first seeded student)
      var all = window.RoverStore ? window.RoverStore.getUsers() : [];
      state.user = all.find(function (u) { return u.role !== 'admin'; }) || null;
    }
    if (!state.user) {
      window.location.href = 'login.html';
      return;
    }
    $('navAccBadge').textContent = state.user.accountNumber || '—';
    $('gateLoading').style.display = 'none';

    if (!C.canAccess(state.user)) {
      $('gateLocked').style.display = 'block';
      return;
    }
    $('academyApp').style.display = 'block';
    $('notesWatermark').textContent = 'ROVER TRADING • STUDENT ' + (state.user.accountNumber || '') + ' • CONFIDENTIAL';

    var curr = C.getCurriculum();
    $('academyTitle').textContent = curr.title || 'Rover Trading Video Academy';
    $('academySubtitle').textContent = curr.subtitle || '';
    curr.chapters.forEach(function (ch) { state.expanded[ch.id] = true; });

    // pick lesson: URL param > first incomplete > first
    var params = new URLSearchParams(window.location.search);
    var wanted = params.get('lesson');
    var all = C.allLessons();
    var prog = C.getProgress(state.user.id);
    var pick = null;
    if (wanted && C.getLesson(wanted)) pick = wanted;
    if (!pick) {
      var firstIncomplete = all.find(function (x) { return !(prog.lessons[x.lesson.id] || {}).completed; });
      pick = firstIncomplete ? firstIncomplete.lesson.id : (all[0] && all[0].lesson.id);
    }
    if (!pick) {
      $('academyApp').innerHTML = '<div class="gate"><div class="big">📭</div><h2>No lessons published yet</h2><p>Your instructor is preparing the curriculum. Check back soon.</p></div>';
      return;
    }
    renderSidebar();
    selectLesson(pick, true);

    window.addEventListener('roverAcademySync', function (e) {
      var col = e.detail && e.detail.collection;
      if (col === 'curriculum') { renderSidebar(); selectLesson(state.lessonId, true, true); }
      if (col === 'progress' || col === 'submissions') { renderSidebar(); renderOverall(); renderTask(); renderWatchState(); renderCompleteBadge(); }
    });
  }

  // ---------------- sidebar & progress ----------------
  function renderOverall() {
    var stats = C.computeStats(state.user.id);
    $('overallPct').textContent = stats.percent + '%';
    $('overallBar').style.width = stats.percent + '%';
    $('overallDetail').textContent = stats.completed + ' of ' + stats.total + ' lessons complete • quiz avg ' + stats.quizAvg + '%';
  }

  function renderSidebar() {
    renderOverall();
    var curr = C.getCurriculum();
    var stats = C.computeStats(state.user.id);
    var prog = C.getProgress(state.user.id);
    var html = curr.chapters.map(function (ch) {
      var cs = stats.chapters[ch.id] || { total: ch.lessons.length, completed: 0 };
      var pct = cs.total ? Math.round((cs.completed / cs.total) * 100) : 0;
      var open = state.expanded[ch.id] !== false;
      var lessons = ch.lessons.map(function (l) {
        var lp = prog.lessons[l.id] || {};
        var ico = lp.completed ? '✓' : (lp.watched ? '▶' : (l.videoType && l.videoType !== 'none' ? '▶' : '○'));
        var active = state.lessonId === l.id ? ' active' : '';
        return '<div class="lesson-row' + active + '" onclick="AcademyPlayer.selectLesson(\'' + l.id + '\')">' +
          '<div class="lesson-ico' + (lp.completed ? ' done' : '') + '">' + ico + '</div>' +
          '<div class="lesson-name">' + C.esc(l.title) + '</div>' +
          '<div class="lesson-dur">' + (l.duration || '—') + ' min</div>' +
        '</div>';
      }).join('');
      return '<div class="ch-block">' +
        '<div class="ch-head" onclick="AcademyPlayer.toggleChapter(\'' + ch.id + '\')">' +
          '<div><div class="ch-title">Chapter ' + String(ch.number).padStart(2, '0') + ' — ' + C.esc(ch.title) + '</div>' +
          '<div class="ch-meta">' + cs.completed + '/' + cs.total + ' lessons • ' + (open ? 'tap to collapse' : 'tap to expand') + '</div></div>' +
          '<div class="ch-pct">' + pct + '%</div>' +
        '</div>' +
        (open ? lessons : '') +
      '</div>';
    }).join('');
    $('chapterSidebar').innerHTML = html;
  }

  function toggleChapter(chId) {
    state.expanded[chId] = state.expanded[chId] === false;
    renderSidebar();
  }

  // ---------------- lesson rendering ----------------
  function selectLesson(lessonId, keepPane, fromSync) {
    var found = C.getLesson(lessonId);
    if (!found) return;
    var lessonChanged = state.lessonId !== lessonId;
    state.lessonId = lessonId;
    if (!fromSync || lessonChanged) {
      state.quizAnswers = {};
      state.quizSubmitted = false;
    }
    try { window.history.replaceState(null, '', 'academy.html?lesson=' + lessonId); } catch (e) {}

    $('lessonChapterBadge').textContent = 'Chapter ' + String(found.chapter.number).padStart(2, '0') + ' • ' + found.chapter.title;
    $('lessonTitle').textContent = found.lesson.title;
    $('lessonSummary').textContent = found.lesson.summary || '';
    $('notesBody').innerHTML = found.lesson.notes || '<p>No notes published for this lesson yet.</p>';

    renderCompleteBadge();
    var nextSig = videoSig(found.lesson);
    if (!fromSync || lessonChanged || state.currentVideoSig !== nextSig) {
      renderVideo(found.lesson);
    }
    renderWatchState();
    if (!fromSync || lessonChanged || (!state.quizSubmitted && Object.keys(state.quizAnswers).length === 0)) {
      renderQuiz();
    }
    renderTask();
    renderSidebar();
    if (!keepPane) showPane('notes');

    var all = C.allLessons();
    var idx = all.findIndex(function (x) { return x.lesson.id === lessonId; });
    $('btnPrevLesson').disabled = idx <= 0;
    $('btnNextLesson').disabled = idx >= all.length - 1;
    if (!fromSync) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCompleteBadge() {
    var prog = C.getProgress(state.user.id);
    var lp = prog.lessons[state.lessonId] || {};
    $('lessonCompleteBadge').innerHTML = lp.completed
      ? '<span class="ch-badge" style="font-size:12px;">✓ Lesson completed</span>'
      : '<span class="badge" style="font-size:11px;">In progress</span>';
  }

  function renderWatchState() {
    var prog = C.getProgress(state.user.id);
    var lp = prog.lessons[state.lessonId] || {};
    var el = $('watchState');
    var btn = $('btnMarkWatched');
    if (lp.watched) {
      el.textContent = '✓ Video watched' + (lp.quizPassed ? ' • quiz passed' : ' • pass the quiz to complete this lesson');
      el.className = 'watch-state done';
      btn.style.display = 'none';
    } else {
      el.textContent = '▶ Watch at least 85% of the video (or mark it manually after watching).';
      el.className = 'watch-state';
      btn.style.display = 'inline-block';
    }
  }

  function cleanupVideo() {
    var shell = $('videoShell');
    var old = shell.querySelector('video, iframe');
    if (old) old.remove();
    if (state.videoObjectUrl) { try { URL.revokeObjectURL(state.videoObjectUrl); } catch (e) {} state.videoObjectUrl = null; }
  }

  function showVideoError(lesson) {
    var emptyEl = $('videoEmpty');
    if (!emptyEl) return;
    emptyEl.innerHTML = '<div class="big">⚠</div><strong>Video could not be loaded</strong>' +
      '<span style="font-size:12.5px">Please check your connection and try reloading the lesson video.</span>' +
      '<button class="btn btn-outline btn-sm" style="margin-top:6px" onclick="AcademyPlayer.retryVideo()">↻ Retry video</button>';
    emptyEl.style.display = 'flex';
  }

  function renderVideo(lesson, isRetry) {
    cleanupVideo();
    state.currentVideoSig = videoSig(lesson);
    var emptyEl = $('videoEmpty');
    if (lesson && lesson.videoType === 'firestore') {
      emptyEl.innerHTML = '<div class="big">☁</div><strong>Loading lesson video from Firestore…</strong><span id="videoLoadSub" style="font-size:12.5px">Syncing video playback for your session.</span>';
    } else {
      emptyEl.innerHTML = '<div class="big">🎬</div><strong>Lesson video coming soon</strong><span style="font-size:12.5px">Your instructor will upload this lesson\'s recording here. Study the lesson notes below in the meantime.</span>';
    }
    emptyEl.style.display = 'flex';
    $('videoLocalNote').style.display = 'none';
    var forLesson = lesson.id;
    var onProgress = function (done, total) {
      if (state.lessonId !== forLesson) return;
      var sub = $('videoLoadSub');
      if (sub && total > 0) {
        var pct = Math.min(100, Math.round((done / total) * 100));
        sub.textContent = 'Downloading video (' + done + '/' + total + ' parts • ' + pct + '%)…';
      }
    };

    var mountPlayable = function (res) {
      emptyEl.style.display = 'none';
      var shell = $('videoShell');
      if (res.kind === 'youtube') {
        var f = document.createElement('iframe');
        f.src = res.src;
        f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        f.allowFullscreen = true;
        shell.appendChild(f);
      } else {
        var v = document.createElement('video');
        v.controls = true;
        v.controlsList = 'nodownload';
        v.playsInline = true;
        v.preload = 'metadata';
        v.src = res.src;
        if (res.isObjectUrl || res.localOnly) {
          state.videoObjectUrl = res.src;
        }
        if (res.localOnly) {
          $('videoLocalNote').style.display = 'block';
        }
        v.addEventListener('error', function () {
          if (state.lessonId !== forLesson) return;
          cleanupVideo();
          if (!isRetry && typeof C.invalidateVideoCache === 'function') {
            if (lesson && lesson.videoType === 'firestore') {
              C.invalidateVideoCache(lesson).then(function () {
                if (state.lessonId === forLesson) renderVideo(lesson, true);
              });
              return;
            }
            if (typeof C.resolveCloudFallback === 'function') {
              C.resolveCloudFallback(lesson, onProgress).then(function (fb) {
                if (state.lessonId !== forLesson) return;
                if (fb) mountPlayable(fb);
                else showVideoError(lesson);
              });
              return;
            }
          }
          showVideoError(lesson);
        });
        v.addEventListener('timeupdate', function () {
          if (!v.duration) return;
          var pct = v.currentTime / v.duration;
          if (pct >= 0.85) {
            var prog = C.getProgress(state.user.id);
            var lp = prog.lessons[forLesson] || {};
            if (!lp.watched) {
              C.saveLessonProgress(state.user.id, forLesson, { watched: true, watchedAt: new Date().toISOString() });
              C.toast('success', 'Video watched ✓', 'Now pass the quiz to complete this lesson.');
            }
          }
        });
        shell.appendChild(v);
      }
    };

    C.resolveVideo(lesson, onProgress).then(function (res) {
      if (state.lessonId !== forLesson) return; // user moved on
      if (!res) {
        if (!isRetry && lesson && lesson.videoType && lesson.videoType !== 'none' && typeof C.resolveCloudFallback === 'function') {
          return C.resolveCloudFallback(lesson, onProgress).then(function (fb) {
            if (state.lessonId !== forLesson) return;
            if (fb) mountPlayable(fb);
            else showVideoError(lesson);
          });
        }
        if (lesson && lesson.videoType && lesson.videoType !== 'none') {
          showVideoError(lesson);
        }
        return;
      }
      mountPlayable(res);
    });
  }

  function retryVideo() {
    var found = C.getLesson(state.lessonId);
    if (!found) return;
    if (typeof C.invalidateVideoCache === 'function') {
      C.invalidateVideoCache(found.lesson).then(function () {
        renderVideo(found.lesson, true);
      });
    } else {
      renderVideo(found.lesson, true);
    }
  }

  function markWatched() {
    C.saveLessonProgress(state.user.id, state.lessonId, { watched: true, watchedAt: new Date().toISOString() });
    C.toast('success', 'Marked as watched', 'Pass the quiz to complete this lesson.');
    renderWatchState(); renderSidebar(); renderCompleteBadge();
  }

  // ---------------- panes ----------------
  function showPane(name) {
    ['notes', 'quiz', 'task'].forEach(function (p) {
      $('pane' + p.charAt(0).toUpperCase() + p.slice(1)).classList.toggle('active', p === name);
      $('st' + p.charAt(0).toUpperCase() + p.slice(1)).classList.toggle('active', p === name);
    });
  }

  // ---------------- quiz ----------------
  function renderQuiz() {
    var found = C.getLesson(state.lessonId);
    var quiz = (found && found.lesson.quiz) || [];
    var prog = C.getProgress(state.user.id);
    var lp = prog.lessons[state.lessonId] || {};
    var passMark = C.getCurriculum().passMark || 60;
    var wrap = $('quizWrap');

    if (!quiz.length) {
      wrap.innerHTML = '<p style="color:var(--muted);font-size:13px;">No quiz published for this lesson yet.</p>';
      return;
    }
    var head = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
      '<div style="font-size:13px;color:var(--muted);">Pass mark: <strong style="color:#fff">' + passMark + '%</strong> • ' + quiz.length + ' questions' +
      (typeof lp.quizBest === 'number' ? ' • your best: <strong style="color:var(--green)">' + lp.quizBest + '%</strong>' : '') + '</div>' +
      (lp.quizPassed ? '<span class="ch-badge">✓ Quiz passed</span>' : '') +
    '</div>';

    var qs = quiz.map(function (q, qi) {
      var opts = q.options.map(function (opt, oi) {
        var checked = state.quizAnswers[qi] === oi ? ' checked' : '';
        var cls = '';
        if (state.quizSubmitted) {
          if (oi === q.answer) cls = ' correct';
          else if (state.quizAnswers[qi] === oi) cls = ' wrong';
        }
        return '<label class="quiz-opt' + cls + '"><input type="radio" name="qq' + qi + '" value="' + oi + '"' + checked +
          (state.quizSubmitted ? ' disabled' : '') + ' onchange="AcademyPlayer.answer(' + qi + ',' + oi + ')"><span>' + C.esc(opt) + '</span></label>';
      }).join('');
      var explain = state.quizSubmitted ? '<div class="quiz-explain">💡 ' + C.esc(q.explain || '') + '</div>' : '';
      return '<div class="quiz-q"><h4>' + (qi + 1) + '. ' + C.esc(q.q) + '</h4>' + opts + explain + '</div>';
    }).join('');

    var result = '';
    var actions = '';
    if (state.quizSubmitted) {
      var score = gradeQuiz(quiz);
      var passed = score >= passMark;
      result = '<div class="quiz-result ' + (passed ? 'pass' : 'fail') + '">' +
        (passed ? '🎉 Passed with ' + score + '%!' : 'Score: ' + score + '% — you need ' + passMark + '% to pass.') +
        (passed ? ' Review the explanations below.' : ' Review the explanations and try again.') + '</div>';
      actions = passed
        ? '<button class="btn btn-outline btn-sm" onclick="AcademyPlayer.retakeQuiz()">Retake for a better score</button>'
        : '<button class="btn btn-green" onclick="AcademyPlayer.retakeQuiz()">Try again →</button>';
    } else {
      actions = '<button class="btn btn-green" onclick="AcademyPlayer.submitQuiz()">Submit answers</button>';
    }
    wrap.innerHTML = head + result + qs + '<div style="margin-top:6px;">' + actions + '</div>';
  }

  function gradeQuiz(quiz) {
    var correct = 0;
    quiz.forEach(function (q, qi) { if (state.quizAnswers[qi] === q.answer) correct++; });
    return quiz.length ? Math.round((correct / quiz.length) * 100) : 0;
  }

  function answer(qi, oi) { state.quizAnswers[qi] = oi; }

  function submitQuiz() {
    var found = C.getLesson(state.lessonId);
    var quiz = (found && found.lesson.quiz) || [];
    if (!quiz.length) return;
    var unanswered = quiz.filter(function (q, qi) { return state.quizAnswers[qi] === undefined; }).length;
    if (unanswered) {
      C.toast('warning', 'Answer all questions', unanswered + ' question(s) still unanswered.');
      return;
    }
    var score = gradeQuiz(quiz);
    var passMark = C.getCurriculum().passMark || 60;
    var passed = score >= passMark;
    var prog = C.getProgress(state.user.id);
    var lp = prog.lessons[state.lessonId] || {};
    state.quizSubmitted = true;
    C.saveLessonProgress(state.user.id, state.lessonId, {
      quizBest: Math.max(score, lp.quizBest || 0),
      quizPassed: !!(lp.quizPassed || passed),
      quizAttempts: (lp.quizAttempts || 0) + 1,
      quizLastAt: new Date().toISOString()
    });
    if (passed) C.toast('success', 'Quiz passed 🎉', 'Score: ' + score + '%. ' + (lp.watched ? 'Lesson completed!' : 'Mark the video as watched to complete the lesson.'));
    else C.toast('warning', 'Not quite', 'Score: ' + score + '%. Read the explanations and retake.');
    renderQuiz(); renderSidebar(); renderWatchState(); renderCompleteBadge();
  }

  function retakeQuiz() {
    state.quizAnswers = {};
    state.quizSubmitted = false;
    renderQuiz();
  }

  // ---------------- practical task ----------------
  var taskShot = null; // compressed dataURL staged for submission

  function renderTask() {
    var found = C.getLesson(state.lessonId);
    var task = found && found.lesson.task;
    var wrap = $('taskWrap');
    if (!task) {
      wrap.innerHTML = '<p style="color:var(--muted);font-size:13px;">No practical task published for this lesson yet.</p>';
      return;
    }
    var sub = C.getSubmissionForLesson(state.user.id, state.lessonId);
    var html = '<div class="task-box"><h4>✍ ' + C.esc(task.title) + '</h4><p>' + C.esc(task.instructions) + '</p>' +
      (task.requireScreenshot ? '<p style="margin-top:8px;font-size:12px;color:var(--warn);">📸 A chart/account screenshot is required for this task.</p>' : '') + '</div>';

    if (sub) {
      html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<div style="font-size:13px;color:var(--muted);">Your submission • ' + C.fmtDate(sub.submittedAt) + '</div>' + C.statusBadge(sub.status) + '</div>' +
        '<div class="feedback-box"><strong style="font-size:12px;color:var(--muted);">YOUR ANSWER</strong><p style="margin-top:4px;white-space:pre-wrap;">' + C.esc(sub.text) + '</p>' +
        (sub.screenshot ? '<img class="shot-preview" src="' + sub.screenshot + '" onclick="AcademyPlayer.lightbox(this.src)" alt="Task screenshot">' : '') + '</div>';
      if (sub.feedback) {
        html += '<div class="feedback-box" style="border-left:4px solid var(--gold);"><strong style="font-size:12px;color:var(--gold);">INSTRUCTOR FEEDBACK</strong><p style="margin-top:4px;">' + C.esc(sub.feedback) + '</p></div>';
      }
      if (sub.status === 'approved') {
        html += '<div style="margin-top:12px;font-size:13px;color:var(--green);font-weight:700;">✓ Task approved — great work. Move on to the next lesson.</div>';
      } else if (sub.status === 'pending') {
        html += '<div style="margin-top:12px;font-size:12.5px;color:var(--muted);">⏳ Waiting for instructor review. You can continue with other lessons meanwhile.</div>';
      }
    }

    var showForm = !sub || sub.status === 'revision';
    if (showForm) {
      html += (sub && sub.status === 'revision' ? '<div style="margin:14px 0 4px;font-size:13px;font-weight:700;color:var(--red);">Revise and resubmit:</div>' : '') +
        '<label class="form-label">Your answer / explanation</label>' +
        '<textarea class="form-control" id="taskText" placeholder="Type your answer, calculations or explanation here…"></textarea>' +
        '<label class="form-label">Screenshot ' + (task.requireScreenshot ? '(required)' : '(optional)') + '</label>' +
        '<input type="file" class="form-control" id="taskShot" accept="image/*" onchange="AcademyPlayer.stageTaskShot(this)">' +
        '<div id="taskShotPreview"></div>' +
        '<div style="margin-top:14px;"><button class="btn btn-green" id="btnSubmitTask" onclick="AcademyPlayer.submitTask()">' + (sub ? 'Resubmit task →' : 'Submit task for review →') + '</button></div>';
    }
    wrap.innerHTML = html;
    taskShot = null;
  }

  function stageTaskShot(input) {
    var file = input.files && input.files[0];
    if (!file) { taskShot = null; $('taskShotPreview').innerHTML = ''; return; }
    C.compressImage(file).then(function (dataUrl) {
      taskShot = dataUrl;
      $('taskShotPreview').innerHTML = '<img class="shot-preview" src="' + dataUrl + '" alt="Staged screenshot">';
    }).catch(function (e) {
      input.value = '';
      taskShot = null;
      C.toast('error', 'Image error', e.message);
    });
  }

  function submitTask() {
    var found = C.getLesson(state.lessonId);
    var task = found && found.lesson.task;
    var text = ($('taskText').value || '').trim();
    if (text.length < 10) { C.toast('warning', 'Answer too short', 'Please write a proper answer (at least a sentence or two).'); return; }
    if (task.requireScreenshot && !taskShot) { C.toast('warning', 'Screenshot required', 'Attach a screenshot for this task before submitting.'); return; }
    var btn = $('btnSubmitTask');
    btn.disabled = true; btn.textContent = 'Submitting…';
    C.submitTask({ lessonId: state.lessonId, text: text, screenshot: taskShot }).then(function () {
      C.toast('success', 'Task submitted ✍', 'Your instructor will review it and leave feedback.');
      renderTask();
    }).catch(function (e) {
      C.toast('error', 'Submission failed', e.message);
      btn.disabled = false; btn.textContent = 'Submit task for review →';
    });
  }

  // ---------------- navigation ----------------
  function step(dir) {
    var all = C.allLessons();
    var idx = all.findIndex(function (x) { return x.lesson.id === state.lessonId; });
    var next = all[idx + dir];
    if (next) selectLesson(next.lesson.id);
  }

  function lightbox(src) {
    $('lightboxImg').src = src;
    $('lightbox').classList.add('show');
  }

  window.AcademyPlayer = {
    selectLesson: selectLesson,
    toggleChapter: toggleChapter,
    showPane: showPane,
    markWatched: markWatched,
    answer: answer,
    submitQuiz: submitQuiz,
    retakeQuiz: retakeQuiz,
    stageTaskShot: stageTaskShot,
    submitTask: submitTask,
    prevLesson: function () { step(-1); },
    nextLesson: function () { step(1); },
    retryVideo: retryVideo,
    lightbox: lightbox
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
