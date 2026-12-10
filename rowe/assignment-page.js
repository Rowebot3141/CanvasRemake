/* =====================================================================
   rowe/assignment-page.js  ·  OWNER: Rowe

   One assignment, instructions and submission side by side
   (PRD SUB-1 to SUB-7):
   - Left: instructions, attachments, rubric, help (resources, FAQ,
     message the teacher)
   - Right: submit text, files or a link; drafts save on every keystroke
   - Drag the divider to resize; on phones the two sides become tabs
   - Graded work shows a feedback panel at the top
   Submitting is SIMULATED: it is saved in this browser only.

   Link format:  #/assignment/calc-4
   Fires:        App.emit('submission', { id })   App.emit('feedback:seen', { id })
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const TYPE_LABEL = { text: 'Text entry', file: 'File upload', url: 'Website link', log: 'Practice log' };
  const TYPE_ICON = { text: 'text', file: 'upload', url: 'link', log: 'timer' };

  // Remembered while the site is open
  const ui = { resubmitting: {}, tab: {}, pane: 'left', preview: {} };

  /* ---------- Saved data helpers ---------- */
  function draftOf(id) {
    return App.store.get('drafts')[id] || { text: '', files: [], url: '' };
  }
  function saveDraft(id, patch) {
    App.store.update('drafts', (d) => {
      d[id] = Object.assign({ text: '', files: [], url: '' }, d[id], patch, { savedAt: new Date().toISOString() });
    });
  }
  function mySubmission(id) {
    return App.store.get('submissions')[id] || null;
  }

  /* ---------- Left side ---------- */
  function feedbackHTML(a) {
    const g = a.given;
    const pct = Math.round((g.score / a.points) * 100);
    const teacher = App.db.course(a.course).teacher;
    return (
      '<section class="feedback-panel" aria-label="Grade and feedback">' +
      '<div class="fb-score"><strong>' + g.score + '<small>/' + a.points + '</small></strong><span>' + pct + '% · ' + U.letter(pct) + '</span></div>' +
      '<div class="fb-body"><h2>Feedback from ' + esc(teacher) + '</h2>' +
      (g.feedback ? '<blockquote>' + esc(g.feedback) + '</blockquote>' : '<p class="muted">No comment left.</p>') +
      '<p class="muted small">Graded ' + esc(U.fmtDate(App.db.when(g.gradedAt))) + (a.rubric && g.rubricScores ? ' · rubric scores are below the instructions' : '') + '</p></div>' +
      '</section>'
    );
  }

  function rubricHTML(a) {
    if (!a.rubric) return '';
    const scores = a.given && a.given.state === 'graded' && a.given.rubricScores;
    return (
      '<h3 class="pane-heading">Rubric</h3><div class="table-wrap"><table class="table rubric"><thead><tr><th>Criterion</th>' + (scores ? '<th>Score</th>' : '') + '<th>Points</th></tr></thead><tbody>' +
      a.rubric.map((r, i) => '<tr><td>' + esc(r.criterion) + '</td>' + (scores ? '<td><strong>' + scores[i] + '</strong></td>' : '') + '<td>' + r.points + '</td></tr>').join('') +
      '<tr class="rubric-total"><td>Total</td>' + (scores ? '<td><strong>' + scores.reduce((s, n) => s + n, 0) + '</strong></td>' : '') + '<td>' + a.points + '</td></tr>' +
      '</tbody></table></div>'
    );
  }

  function helpHTML(a, course) {
    const h = a.help || { resources: [], faq: [] };
    return (
      '<details class="help-dock"><summary>' + icon('message', 18) + '<span>Need help with this assignment?</span>' + icon('chevronDown', 16) + '</summary><div class="help-body">' +
      (h.resources && h.resources.length
        ? '<h4>From ' + esc(course.teacher) + '</h4><ul class="help-links">' +
          h.resources.map((r) => '<li>' + icon('link', 16) + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' : '<span>' + esc(r.title) + '</span>') + '</li>').join('') +
          '</ul>'
        : '') +
      (h.faq && h.faq.length ? '<h4>Common questions</h4>' + h.faq.map((f) => '<details class="faq"><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>').join('') : '') +
      '<h4>Ask your teacher</h4>' +
      '<div class="ask-box"><p class="muted small">To: ' + esc(course.teacher) + ' · About: ' + esc(a.title) + ' (' + esc(course.short) + ', period ' + App.db.period(course) + ')</p>' +
      '<textarea class="textarea ask-text" rows="3" placeholder="Type your question…" data-ask></textarea>' +
      '<button class="btn btn-small" data-ask-send>Send question</button> <span class="sim-note">Simulated</span></div>' +
      '</div></details>'
    );
  }

  function leftHTML(a, course, st) {
    if (st === 'locked') {
      const u = App.db.unlockDate(a);
      return '<div class="lock-box">' + icon('lock', 28) + '<h2>Opens ' + esc(U.fmtDayInline(u)) + ' at ' + esc(U.fmtTime(u)) + '</h2><p class="muted">Instructions appear when ' + esc(course.teacher) + ' opens this assignment. It won’t show up in your to-do list or notifications until then.</p></div>';
    }
    return (
      '<div class="prose">' + a.description + '</div>' +
      (a.attachments && a.attachments.length
        ? '<div class="pane-heading attach-head"><h3>Attachments</h3>' +
          (a.attachments.length > 1 ? '<button class="btn btn-small" data-download-all>' + icon('download', 16) + 'Download all (.zip)</button>' : '') + '</div>' +
          '<div class="attachments">' +
          a.attachments
            .map(
              (f) =>
                '<span class="file-chip-group"><button class="file-chip" data-attachment="' + esc(f) + '" title="Preview ' + esc(f) + '">' + icon('file', 16) + esc(f) + '</button>' +
                '<button class="file-chip file-chip-dl" data-attachment-dl="' + esc(f) + '" aria-label="Download ' + esc(f) + '" title="Download">' + icon('download', 16) + '</button></span>'
            )
            .join('') +
          '</div>'
        : '') +
      rubricHTML(a) +
      helpHTML(a, course)
    );
  }

  /* ---------- Right side ---------- */
  function receiptHTML(a, sub, fromTeacherSide) {
    const when = new Date(sub.submittedAt);
    let content = '';
    if (sub.type === 'text' && sub.text) content = '<div class="receipt-text">' + esc(sub.text.slice(0, 400)) + (sub.text.length > 400 ? '…' : '') + '</div>';
    if (sub.type === 'file' && sub.files) content = submittedFilesHTML(a, sub);
    if (sub.type === 'log' && App.practiceLog) content = App.practiceLog.receiptHTML(a, sub);
    if (sub.type === 'url' && sub.url) content = '<p>' + icon('link', 16) + ' <a href="' + esc(sub.url) + '" target="_blank" rel="noopener">' + esc(sub.url) + '</a></p>';
    const graded = U.statusOf(a) === 'graded';
    return (
      '<div class="receipt">' +
      '<div class="receipt-head">' + icon('check', 22) + '<div><strong>' + (graded ? 'Graded' : 'Submitted') + '</strong><p class="muted small">' + esc(U.fmtDate(when)) + ' at ' + esc(U.fmtTime(when)) + (sub.late ? ' · <span class="text-warning">late</span>' : '') + (sub.attempt ? ' · attempt ' + sub.attempt : '') + '</p></div></div>' +
      content +
      (fromTeacherSide ? '' : '<p class="sim-note">' + icon('alert', 14) + 'Simulated: saved on this device only, nothing was sent.</p>') +
      '<button class="btn" data-resubmit>' + (graded ? 'Submit a new attempt' : 'Resubmit') + '</button>' +
      '</div>'
    );
  }

  /* Submitted files: preview the chosen one, download one or all */
  function submittedFilesHTML(a, sub) {
    const files = sub.files;
    const sel = Math.min(ui.preview[a.id] || 0, files.length - 1);
    return (
      '<div class="sub-files">' +
      '<div class="sub-files-head"><span class="label">' + U.plural(files.length, 'file') + '</span>' +
      (files.length > 1 ? '<button class="btn btn-small" data-sub-download-all>' + icon('download', 16) + 'Download all (.zip)</button>' : '') + '</div>' +
      '<ul class="file-list sub-file-list">' +
      files
        .map(
          (f, i) =>
            '<li class="' + (i === sel ? 'is-selected' : '') + '"><button class="sub-file-name" data-sub-preview="' + i + '" aria-pressed="' + (i === sel) + '">' + icon(App.files && App.files.kind(f.name, f.type) ? 'eye' : 'file', 16) + '<span class="truncate">' + esc(f.name) + '</span></button>' +
            '<span class="muted small">' + fmtSize(f.size) + '</span>' +
            '<button class="btn-icon btn-small" data-sub-download="' + i + '" aria-label="Download ' + esc(f.name) + '" title="Download">' + icon('download', 16) + '</button></li>'
        )
        .join('') +
      '</ul>' +
      '<div class="file-preview" data-sub-preview-box aria-live="polite"></div>' +
      '</div>'
    );
  }

  function fmtSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function formHTML(a, st) {
    const types = a.submit;
    const tab = ui.tab[a.id] && types.includes(ui.tab[a.id]) ? ui.tab[a.id] : types[0];
    ui.tab[a.id] = tab;
    const d = draftOf(a.id);
    const due = App.db.dueDate(a);
    return (
      (st === 'missing' ? '<div class="late-warning">' + icon('alert', 18) + '<span>This was due ' + esc(U.fmtDayInline(due)) + ' at ' + esc(U.fmtTime(due)) + '. It will be marked late.</span></div>' : '') +
      (types.length > 1
        ? '<div class="tabs submit-tabs" role="tablist">' + types.map((t) => '<button class="tab" role="tab" data-submit-tab="' + t + '" aria-selected="' + (t === tab) + '">' + icon(TYPE_ICON[t], 16) + TYPE_LABEL[t] + '</button>').join('') + '</div>'
        : '<p class="label">' + TYPE_LABEL[tab] + '</p>') +
      '<div class="submit-panel">' +
      (tab === 'text'
        ? '<textarea class="textarea submit-text" data-text placeholder="Write your answer here. It saves as you type." aria-label="Your answer">' + esc(d.text) + '</textarea>' +
          '<div class="save-line"><span data-words>' + U.plural(wordCount(d.text), 'word') + '</span><span data-saved>' + (d.savedAt ? 'Draft saved ' + U.fmtTime(new Date(d.savedAt)) : '') + '</span></div>'
        : '') +
      (tab === 'file'
        ? '<label class="dropzone" data-dropzone>' + icon('upload', 28) + '<strong>Drop files here or choose files</strong><span class="muted small">Photos of paper work, PDFs, documents. Several files at once.</span>' +
          '<input type="file" multiple data-file-input class="sr-only"></label>' +
          '<ul class="file-list" data-file-list>' + fileListHTML(d.files) + '</ul>'
        : '') +
      (tab === 'log' && App.practiceLog ? '<div class="practice-log" data-log>' + App.practiceLog.editorHTML(a) + '</div>' : '') +
      (tab === 'url'
        ? '<label class="field"><span>Link to your work</span><input class="input" type="url" placeholder="https://" data-url value="' + esc(d.url) + '"></label><p class="muted small" data-url-hint></p>'
        : '') +
      '</div>' +
      (tab === 'log' ? '<p class="log-hint small" data-log-hint></p>' : '') +
      '<div class="submit-bar"><span class="sim-note">' + icon('alert', 14) + 'Simulated submission</span><button class="btn btn-primary" data-submit>' + (tab === 'log' ? 'Turn in log' : 'Submit assignment') + '</button></div>'
    );
  }

  function fileListHTML(files) {
    return (files || [])
      .map(
        (f, i) =>
          '<li>' + icon('file', 16) + '<span class="truncate">' + esc(f.name) + '</span><span class="muted small">' + fmtSize(f.size) + '</span>' +
          (f.progress < 100 ? '<span class="progress"><span style="width:' + f.progress + '%"></span></span>' : '<span class="text-success small">Ready</span>') +
          '<button class="btn-icon btn-small" data-remove-file="' + i + '" aria-label="Remove ' + esc(f.name) + '">' + icon('x', 16) + '</button></li>'
      )
      .join('');
  }

  function wordCount(text) {
    return (text || '').trim() ? text.trim().split(/\s+/).length : 0;
  }

  function rightHTML(a, st) {
    const course = App.db.course(a.course);
    if (st === 'locked') return '<div class="empty-small">' + icon('lock', 22) + '<p>Submission opens when the assignment unlocks.</p></div>';
    if (st === 'excused') return '<div class="empty-small"><p><strong>Excused.</strong> ' + esc(course.teacher) + ' excused this one, so there’s nothing to turn in.</p></div>';
    if (!a.submit.length) {
      return '<div class="in-class">' + icon('book', 26) + '<h3>Done in class</h3><p class="muted">There’s no online submission. ' + esc(a.type === 'quiz' ? 'Study and bring what you need.' : 'Turn it in during class.') + '</p>' +
        (App.planner ? '<a class="btn" href="#/planner">Plan study time</a>' : '') + '</div>';
    }
    const mine = mySubmission(a.id);
    if (!ui.resubmitting[a.id]) {
      if (mine) return receiptHTML(a, mine, false);
      if (a.given && a.given.submittedAt) {
        return receiptHTML(a, { type: null, submittedAt: App.db.when(a.given.submittedAt).toISOString(), late: !!a.given.late, attempt: 1 }, true);
      }
    }
    return formHTML(a, st);
  }

  /* ---------- Page ---------- */
  function render(el, params) {
    const a = App.db.assignment(params.id);
    if (!a) {
      el.innerHTML = '<div class="empty-state"><h1>Assignment not found</h1><a class="btn" href="#/assignments">All assignments</a></div>';
      return;
    }
    const course = App.db.course(a.course);
    const st = U.statusOf(a);
    const due = App.db.dueDate(a);
    const split = App.store.get('settings').splitPercent || 50;

    // Opening graded work marks its feedback as seen
    if (st === 'graded' && !App.store.get('seenFeedback').includes(a.id)) {
      App.store.update('seenFeedback', (list) => list.concat(a.id));
      App.emit('feedback:seen', { id: a.id });
    }

    el.innerHTML =
      '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/course/' + course.id + '"><span class="dot" style="--c:' + App.db.courseColor(course.id) + '"></span>' + esc(course.name) + '</a><span>/</span><a href="#/course/' + course.id + '/modules">' + esc(a.module) + '</a></nav>' +
      '<header class="asg-header"><h1>' + esc(a.title) + '</h1>' +
      '<div class="asg-facts">' +
      '<span>' + icon('clock', 16) + esc(U.fmtDue(due)) + (st === 'open' || st === 'draft' ? ' <span class="muted">(' + esc(U.fmtDueIn(due)) + ')</span>' : '') + '</span>' +
      '<span>' + icon('star', 16) + a.points + ' points · ' + esc(a.category) + '</span>' +
      (a.submit.length ? '<span>' + icon('upload', 16) + a.submit.map((t) => TYPE_LABEL[t]).join(', ') + '</span>' : '') +
      (a.minutes ? '<span>' + icon('timer', 16) + 'About ' + U.fmtMinutes(a.minutes) + '</span>' : '') +
      U.statusBadge(a, st) +
      '</div></header>' +
      (st === 'graded' ? feedbackHTML(a) : '') +
      '<div class="tabs pane-tabs" role="tablist"><button class="tab" data-pane="left" aria-selected="' + (ui.pane === 'left') + '">Instructions</button><button class="tab" data-pane="right" aria-selected="' + (ui.pane === 'right') + '">Submit</button></div>' +
      '<div class="split show-' + ui.pane + '" data-split style="--split:' + split + '%">' +
      '<section class="pane pane-left card" aria-label="Instructions">' + leftHTML(a, course, st) + '</section>' +
      '<div class="divider" role="separator" aria-orientation="vertical" aria-label="Resize panels" aria-valuemin="25" aria-valuemax="75" aria-valuenow="' + split + '" tabindex="0"><span></span></div>' +
      '<section class="pane pane-right card" aria-label="Submission"><h2 class="pane-title">Your work</h2><div data-right>' + rightHTML(a, st) + '</div></section>' +
      '</div>';

    wireLeft(el, a, course);
    wireRight(el, a);
    wireSplit(el);
  }

  function wireLeft(el, a, course) {
    const loadAttachment = (name) => App.files.attachment(name, a).then((blob) => ({ blob, name, type: blob.type }));
    el.querySelectorAll('[data-attachment]').forEach((b) =>
      b.addEventListener('click', () => App.files.openPreview({ name: b.dataset.attachment, load: () => loadAttachment(b.dataset.attachment) }))
    );
    el.querySelectorAll('[data-attachment-dl]').forEach((b) =>
      b.addEventListener('click', () => loadAttachment(b.dataset.attachmentDl).then((f) => App.files.download(f.blob, f.name)))
    );
    const all = el.querySelector('[data-download-all]');
    if (all)
      all.addEventListener('click', () => {
        all.disabled = true;
        Promise.all(a.attachments.map(loadAttachment))
          .then((files) => App.files.zip(files))
          .then((zip) => {
            App.files.download(zip, zipName(a, 'files'));
            App.toast(U.plural(a.attachments.length, 'file') + ' in one .zip', { title: 'Downloading', type: 'success' });
          })
          .finally(() => (all.disabled = false));
      });
    const send = el.querySelector('[data-ask-send]');
    if (send)
      send.addEventListener('click', () => {
        const box = el.querySelector('[data-ask]');
        if (!box.value.trim()) {
          box.focus();
          return;
        }
        box.value = '';
        App.toast(course.teacher + ' will see which assignment you asked about. (Simulated: nothing was sent.)', { title: 'Question sent', type: 'success' });
      });
    el.querySelectorAll('[data-pane]').forEach((b) =>
      b.addEventListener('click', () => {
        ui.pane = b.dataset.pane;
        const split = el.querySelector('[data-split]');
        split.classList.remove('show-left', 'show-right');
        split.classList.add('show-' + ui.pane);
        el.querySelectorAll('[data-pane]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      })
    );
  }

  function wireRight(el, a) {
    const right = el.querySelector('[data-right]');
    const redrawRight = () => {
      right.innerHTML = rightHTML(a, U.statusOf(a));
      wireRight(el, a);
    };

    const resub = right.querySelector('[data-resubmit]');
    if (resub)
      resub.addEventListener('click', () => {
        ui.resubmitting[a.id] = true;
        redrawRight();
      });

    wireSubmittedFiles(right, a);

    right.querySelectorAll('[data-submit-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        ui.tab[a.id] = b.dataset.submitTab;
        redrawRight();
      })
    );

    const submitBtn = right.querySelector('[data-submit]');
    if (!submitBtn) return;

    function ready() {
      const d = draftOf(a.id);
      const tab = ui.tab[a.id];
      if (tab === 'text') return wordCount(d.text) > 0;
      if (tab === 'file') return d.files.length > 0 && d.files.every((f) => f.progress >= 100);
      if (tab === 'url') return isUrl(d.url);
      if (tab === 'log') return !!App.practiceLog && App.practiceLog.ready(a);
      return false;
    }
    const logHint = right.querySelector('[data-log-hint]');
    const updateButton = () => {
      submitBtn.disabled = !ready();
      if (logHint) logHint.textContent = App.practiceLog.problem(a);
    };
    updateButton();

    // Text: save on every keystroke (SUB-4)
    const text = right.querySelector('[data-text]');
    if (text) {
      text.addEventListener('input', () => {
        saveDraft(a.id, { text: text.value });
        right.querySelector('[data-words]').textContent = U.plural(wordCount(text.value), 'word');
        right.querySelector('[data-saved]').textContent = 'Draft saved ' + U.fmtTime(new Date());
        updateButton();
      });
    }

    // Files: drag and drop or choose (SUB-3), with a simulated upload bar
    const zone = right.querySelector('[data-dropzone]');
    if (zone) {
      const input = right.querySelector('[data-file-input]');
      const list = right.querySelector('[data-file-list]');
      const addFiles = (fileList) => {
        const picked = Array.from(fileList);
        const added = picked.map((f) => ({ name: f.name, size: f.size, type: f.type || '', progress: 0 }));
        if (!added.length) return;
        // Keep the real file in this browser so it can be previewed after submitting
        if (App.files)
          picked.forEach((file, i) =>
            App.files.save(file).then((fileId) => {
              const files = draftOf(a.id).files.slice();
              const idx = files.findIndex((f) => !f.fileId && f.name === added[i].name && f.size === added[i].size);
              if (idx >= 0) {
                files[idx] = Object.assign({}, files[idx], { fileId });
                saveDraft(a.id, { files });
              }
            })
          );
        const d = draftOf(a.id);
        const files = d.files.concat(added);
        saveDraft(a.id, { files });
        list.innerHTML = fileListHTML(files);
        wireRemove();
        updateButton();
        simulateUpload();
      };
      const simulateUpload = () => {
        const timer = setInterval(() => {
          const d = draftOf(a.id);
          let busy = false;
          const files = d.files.map((f) => {
            if (f.progress < 100) {
              busy = true;
              return Object.assign({}, f, { progress: Math.min(100, f.progress + 20 + Math.round(Math.random() * 15)) });
            }
            return f;
          });
          saveDraft(a.id, { files });
          if (document.body.contains(list)) {
            list.innerHTML = fileListHTML(files);
            wireRemove();
            updateButton();
          }
          if (!busy) clearInterval(timer);
        }, 180);
      };
      const wireRemove = () =>
        list.querySelectorAll('[data-remove-file]').forEach((b) =>
          b.addEventListener('click', (e) => {
            e.preventDefault();
            const files = draftOf(a.id).files.filter((_, i) => i !== Number(b.dataset.removeFile));
            saveDraft(a.id, { files });
            list.innerHTML = fileListHTML(files);
            wireRemove();
            updateButton();
          })
        );
      wireRemove();
      input.addEventListener('change', () => {
        addFiles(input.files);
        input.value = '';
      });
      ['dragenter', 'dragover'].forEach((ev) =>
        zone.addEventListener(ev, (e) => {
          e.preventDefault();
          zone.classList.add('dragging');
        })
      );
      ['dragleave', 'drop'].forEach((ev) =>
        zone.addEventListener(ev, (e) => {
          e.preventDefault();
          zone.classList.remove('dragging');
        })
      );
      zone.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
      if (draftOf(a.id).files.some((f) => f.progress < 100)) simulateUpload();
    }

    // Practice log
    const logEl = right.querySelector('[data-log]');
    if (logEl) App.practiceLog.wireEditor(logEl, a, updateButton);

    // Link
    const url = right.querySelector('[data-url]');
    if (url) {
      const hint = right.querySelector('[data-url-hint]');
      url.addEventListener('input', () => {
        saveDraft(a.id, { url: url.value.trim() });
        hint.textContent = url.value && !isUrl(url.value.trim()) ? 'Enter a full link that starts with https://' : '';
        updateButton();
      });
    }

    // Submit (SUB-5)
    submitBtn.addEventListener('click', () => {
      if (!ready()) return;
      const d = draftOf(a.id);
      const tab = ui.tab[a.id];
      const prev = mySubmission(a.id);
      const attempt = prev ? prev.attempt + 1 : a.given && a.given.submittedAt ? 2 : 1;
      const sub = {
        type: tab,
        text: tab === 'text' ? d.text : '',
        files: tab === 'file' ? d.files.map((f) => ({ name: f.name, size: f.size, type: f.type || '', fileId: f.fileId || null })) : [],
        entries: tab === 'log' && App.practiceLog ? App.practiceLog.entries(a.id).filter((e) => Number(e.minutes) > 0) : undefined,
        url: tab === 'url' ? d.url : '',
        submittedAt: new Date().toISOString(),
        late: new Date() > App.db.dueDate(a),
        attempt,
      };
      App.store.update('submissions', (s) => {
        s[a.id] = sub;
      });
      App.store.update('drafts', (dr) => {
        delete dr[a.id];
      });
      ui.resubmitting[a.id] = false;
      App.emit('submission', { id: a.id });
      App.toast(a.title, { title: sub.late ? 'Submitted late' : 'Submitted', type: 'success' });
      App.router.refresh();
    });
  }

  function zipName(a, what) {
    return (App.db.course(a.course).short + ' ' + a.title + ' ' + what).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-') + '.zip';
  }

  function wireSubmittedFiles(right, a) {
    const box = right.querySelector('[data-sub-preview-box]');
    if (!box) return;
    const sub = mySubmission(a.id);
    if (!sub || !sub.files) return;
    const load = (f) => App.files.get(f.fileId).then((rec) => (rec ? { blob: rec.blob, name: f.name, type: f.type || rec.type } : null));
    const show = (i) => {
      ui.preview[a.id] = i;
      right.querySelectorAll('[data-sub-preview]').forEach((b) => {
        const on = Number(b.dataset.subPreview) === i;
        b.setAttribute('aria-pressed', String(on));
        b.closest('li').classList.toggle('is-selected', on);
      });
      const f = sub.files[i];
      box.innerHTML = '<p class="muted small">Loading preview…</p>';
      load(f).then((file) => {
        if (document.body.contains(box)) App.files.previewInto(box, file || { name: f.name });
      });
    };
    right.querySelectorAll('[data-sub-preview]').forEach((b) => b.addEventListener('click', () => show(Number(b.dataset.subPreview))));
    right.querySelectorAll('[data-sub-download]').forEach((b) =>
      b.addEventListener('click', () => {
        const f = sub.files[Number(b.dataset.subDownload)];
        load(f).then((file) => (file ? App.files.download(file.blob, file.name) : App.toast('This file wasn’t saved in this browser.', { title: f.name, type: 'warning' })));
      })
    );
    const all = right.querySelector('[data-sub-download-all]');
    if (all)
      all.addEventListener('click', () => {
        Promise.all(sub.files.map(load)).then((files) => {
          const have = files.filter(Boolean);
          if (!have.length) return App.toast('These files weren’t saved in this browser.', { type: 'warning' });
          App.files.zip(have).then((zip) => App.files.download(zip, zipName(a, 'my-work')));
        });
      });
    show(Math.min(ui.preview[a.id] || 0, sub.files.length - 1));
  }

  function isUrl(value) {
    try {
      const u = new URL(value);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  /* Drag the divider to resize (desktop) */
  function wireSplit(el) {
    const split = el.querySelector('[data-split]');
    const divider = el.querySelector('.divider');
    let percent = App.store.get('settings').splitPercent || 50;
    const set = (p) => {
      percent = Math.max(25, Math.min(75, Math.round(p)));
      split.style.setProperty('--split', percent + '%');
      divider.setAttribute('aria-valuenow', percent);
    };
    const save = () =>
      App.store.update('settings', (s) => {
        s.splitPercent = percent;
      });

    divider.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      divider.setPointerCapture(e.pointerId);
      split.classList.add('resizing');
      const move = (ev) => {
        const rect = split.getBoundingClientRect();
        set(((ev.clientX - rect.left) / rect.width) * 100);
      };
      const up = () => {
        divider.removeEventListener('pointermove', move);
        divider.removeEventListener('pointerup', up);
        split.classList.remove('resizing');
        save();
      };
      divider.addEventListener('pointermove', move);
      divider.addEventListener('pointerup', up);
    });
    divider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') set(percent - 5);
      else if (e.key === 'ArrowRight') set(percent + 5);
      else return;
      e.preventDefault();
      save();
    });
    divider.addEventListener('dblclick', () => {
      set(50);
      save();
    });
  }

  App.router.register('/assignment/:id', {
    nav: 'assignments',
    title: (p) => {
      const a = App.db.assignment(p.id);
      return a ? a.title : 'Assignment';
    },
    render,
  });
})();
