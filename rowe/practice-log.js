/* =====================================================================
   rowe/practice-log.js  ·  OWNER: Rowe

   Practice and workout logs for classes like band and gym.
   An assignment with  submit: ['log']  gets a log instead of a text box:
   - Quick add: minutes (number box) and what you did (bigger box below)
   - The teacher can require the description:  log: { requireDescription: true }
   - Running total you can switch between this week, this month and
     this semester (the choice is remembered)
   - Every entry stays editable until the log is turned in
   - A dashboard widget to log practice in two taps

   Entries are saved in App.store 'practiceLogs': { [assignmentId]: [entry] }
     entry = { id, date: 'YYYY-MM-DD', minutes, text }
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const RANGES = [
    ['week', 'This week'],
    ['month', 'This month'],
    ['semester', 'Semester'],
  ];
  const SEMESTER_END = '2027-01-15'; // end of first semester

  /* ---------- Saved entries ---------- */
  function entries(id) {
    const all = App.store.get('practiceLogs') || {};
    return (all[id] || []).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }
  function updateEntries(id, fn) {
    App.store.update('practiceLogs', (all) => {
      all = all || {};
      all[id] = fn((all[id] || []).slice());
      return all;
    });
  }
  function addEntry(id, entry) {
    updateEntries(id, (list) => list.concat(Object.assign({ id: U.uid('log') }, entry)));
  }
  function patchEntry(id, entryId, patch) {
    updateEntries(id, (list) => list.map((e) => (e.id === entryId ? Object.assign({}, e, patch) : e)));
  }
  function removeEntry(id, entryId) {
    updateEntries(id, (list) => list.filter((e) => e.id !== entryId));
  }

  const isFilled = (e) => Number(e.minutes) > 0;
  function needsText(a, e) {
    return !!(a.log && a.log.requireDescription) && isFilled(e) && !(e.text || '').trim();
  }

  /* Ready to turn in: at least one entry with minutes, and descriptions where required */
  function ready(a) {
    const list = entries(a.id);
    return list.some(isFilled) && !list.some((e) => needsText(a, e));
  }
  function problem(a) {
    const list = entries(a.id);
    if (!list.some(isFilled)) return 'Add at least one entry with minutes to turn in your log.';
    const n = list.filter((e) => needsText(a, e)).length;
    if (n) return U.plural(n, 'entry', 'entries') + ' still ' + (n === 1 ? 'needs' : 'need') + ' a description.';
    return '';
  }

  /* ---------- Running totals ---------- */
  function range() {
    const s = App.store.get('settings');
    return (s && s.practiceLogRange) || 'week';
  }
  function setRange(r) {
    App.store.update('settings', (s) => {
      s.practiceLogRange = r;
    });
  }
  function inRange(iso, r, today = new Date()) {
    if (r === 'week') {
      const start = U.addDays(U.startOfDay(today), -today.getDay()); // Sunday
      return iso >= U.isoDate(start) && iso < U.isoDate(U.addDays(start, 7));
    }
    if (r === 'month') return iso.slice(0, 7) === U.isoDate(today).slice(0, 7);
    return iso >= App.data.bell.abStart && iso <= SEMESTER_END;
  }
  function total(list, r) {
    return list.filter((e) => isFilled(e) && inRange(e.date, r)).reduce((s, e) => s + Number(e.minutes), 0);
  }

  function totalsHTML(a, list) {
    const r = range();
    const mins = total(list, r);
    const goal = a.log && a.log.goalMinutes;
    const label = RANGES.find((x) => x[0] === r)[1].toLowerCase();
    return (
      '<div class="log-totals">' +
      '<div><span class="log-total-num">' + (mins ? U.fmtMinutes(mins) : '0 min') + '</span><span class="muted small"> practiced ' + (r === 'semester' ? 'this semester' : label) + '</span>' +
      (goal && r === 'week' ? '<div class="plan-meter log-meter"><span style="width:' + Math.min(100, Math.round((mins / goal) * 100)) + '%"></span></div><span class="muted small">Weekly goal: ' + U.fmtMinutes(goal) + '</span>' : '') +
      '</div>' +
      '<div class="segmented" role="group" aria-label="Total for">' +
      RANGES.map(([k, l]) => '<button type="button" data-log-range="' + k + '" aria-pressed="' + (k === r) + '">' + l + '</button>').join('') +
      '</div></div>'
    );
  }

  /* ---------- Editor (assignment page, before turning in) ---------- */
  function quickAddHTML(a, compact) {
    const req = a.log && a.log.requireDescription;
    const teacher = App.db.course(a.course).teacher;
    return (
      '<form class="log-add" data-log-add novalidate>' +
      '<div class="log-add-row">' +
      '<label class="field log-minutes"><span>Minutes</span><input class="input" type="number" min="1" max="600" step="1" inputmode="numeric" placeholder="30" data-log-minutes required></label>' +
      (compact ? '' : '<label class="field log-date"><span>Date</span><input class="input" type="date" value="' + U.isoDate(new Date()) + '" data-log-date></label>') +
      '</div>' +
      '<label class="field"><span>What did you ' + (a.course === 'fit' ? 'do' : 'practice') + '?' + (req ? ' <em class="log-req">Required by ' + esc(teacher) + '</em>' : ' <em class="muted">Optional</em>') + '</span>' +
      '<textarea class="textarea log-text" rows="' + (compact ? 2 : 3) + '" placeholder="Scales, concert music, long tones…" data-log-text></textarea></label>' +
      '<p class="log-error" data-log-error role="alert"></p>' +
      '<button class="btn btn-primary" type="submit">' + icon('plus', 16) + 'Add entry</button>' +
      '</form>'
    );
  }

  function entryRowHTML(a, e) {
    const d = U.parseIso(e.date);
    const blank = !isFilled(e) && !(e.text || '').trim();
    return (
      '<li class="log-entry' + (blank ? ' is-blank' : '') + (needsText(a, e) ? ' needs-text' : '') + '" data-entry="' + esc(e.id) + '">' +
      '<div class="log-entry-head"><strong>' + esc(U.fmtDate(d)) + '</strong>' + (blank ? '<span class="badge st-open">Not filled in</span>' : '') +
      '<label class="log-entry-min"><input class="input" type="number" min="0" max="600" step="1" inputmode="numeric" value="' + (isFilled(e) ? Number(e.minutes) : '') + '" placeholder="0" data-entry-minutes aria-label="Minutes on ' + esc(U.fmtDate(d)) + '"><span class="muted small">min</span></label>' +
      '<button class="btn-icon btn-small" type="button" data-entry-remove aria-label="Delete entry for ' + esc(U.fmtDate(d)) + '">' + icon('trash', 16) + '</button></div>' +
      '<textarea class="textarea log-entry-text" rows="2" placeholder="What did you work on?" data-entry-text aria-label="What you practiced on ' + esc(U.fmtDate(d)) + '">' + esc(e.text || '') + '</textarea>' +
      '<p class="log-entry-warn small">Add what you practiced. ' + esc(App.db.course(a.course).teacher) + ' requires it.</p>' +
      '</li>'
    );
  }

  function editorHTML(a) {
    const list = entries(a.id);
    return (
      quickAddHTML(a, false) +
      '<div data-log-totals>' + totalsHTML(a, list) + '</div>' +
      '<h3 class="pane-heading">Entries</h3>' +
      (list.length ? '<ul class="log-list" data-log-list>' + list.map((e) => entryRowHTML(a, e)).join('') + '</ul>' : '<p class="muted small" data-log-list>No entries yet.</p>')
    );
  }

  /* onChange() runs after anything changes (so the page can update its Submit button) */
  function wireEditor(el, a, onChange) {
    const redraw = () => {
      const scrollY = window.scrollY;
      el.innerHTML = editorHTML(a);
      wireEditor(el, a, onChange);
      window.scrollTo(0, scrollY);
      onChange();
    };
    const updateTotals = () => {
      el.querySelector('[data-log-totals]').innerHTML = totalsHTML(a, entries(a.id));
      wireRange();
    };
    const wireRange = () =>
      el.querySelectorAll('[data-log-range]').forEach((b) =>
        b.addEventListener('click', () => {
          setRange(b.dataset.logRange);
          updateTotals();
        })
      );
    wireRange();
    wireQuickAdd(el.querySelector('[data-log-add]'), a, redraw);

    el.querySelectorAll('[data-entry]').forEach((row) => {
      const id = row.dataset.entry;
      const minutes = row.querySelector('[data-entry-minutes]');
      const text = row.querySelector('[data-entry-text]');
      const refreshRow = () => {
        const e = entries(a.id).find((x) => x.id === id);
        if (!e) return;
        row.classList.toggle('needs-text', needsText(a, e));
        row.classList.toggle('is-blank', !isFilled(e) && !(e.text || '').trim());
        const badge = row.querySelector('.badge');
        if (badge && (isFilled(e) || (e.text || '').trim())) badge.remove();
        updateTotals();
        onChange();
      };
      minutes.addEventListener('input', () => {
        const n = Math.max(0, Math.min(600, Math.round(Number(minutes.value) || 0)));
        patchEntry(a.id, id, { minutes: n || null });
        refreshRow();
      });
      text.addEventListener('input', () => {
        patchEntry(a.id, id, { text: text.value });
        refreshRow();
      });
      row.querySelector('[data-entry-remove]').addEventListener('click', () => {
        const removed = entries(a.id).find((x) => x.id === id);
        removeEntry(a.id, id);
        redraw();
        App.toast('Entry deleted', {
          action: {
            label: 'Undo',
            onClick() {
              updateEntries(a.id, (list) => list.concat(removed));
              if (document.body.contains(el)) redraw();
            },
          },
        });
      });
    });
  }

  function wireQuickAdd(form, a, after) {
    if (!form) return;
    const err = form.querySelector('[data-log-error]');
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const minutes = Math.round(Number(form.querySelector('[data-log-minutes]').value));
      const text = form.querySelector('[data-log-text]').value.trim();
      const dateInput = form.querySelector('[data-log-date]');
      const date = dateInput && dateInput.value ? dateInput.value : U.isoDate(new Date());
      if (!(minutes > 0) || minutes > 600) {
        err.textContent = 'Enter how many minutes, from 1 to 600.';
        form.querySelector('[data-log-minutes]').focus();
        return;
      }
      if (a.log && a.log.requireDescription && !text) {
        err.textContent = App.db.course(a.course).teacher + ' requires a description. Add what you practiced.';
        form.querySelector('[data-log-text]').focus();
        return;
      }
      // Fill a blank entry for the same day instead of adding a second one
      const blank = entries(a.id).find((e) => e.date === date && !isFilled(e) && !(e.text || '').trim());
      if (blank) patchEntry(a.id, blank.id, { minutes, text });
      else addEntry(a.id, { date, minutes, text });
      App.toast(U.fmtMinutes(minutes) + ' added to ' + a.title, { title: 'Practice logged', type: 'success' });
      after();
    });
  }

  /* ---------- After turning in (read-only) ---------- */
  function receiptHTML(a, sub) {
    const list = (sub.entries || []).slice().sort((x, y) => (x.date < y.date ? 1 : -1));
    const sum = list.reduce((s, e) => s + Number(e.minutes || 0), 0);
    return (
      '<div class="log-receipt"><p><strong>' + U.plural(list.length, 'entry', 'entries') + ' · ' + U.fmtMinutes(sum) + ' total</strong></p>' +
      '<ul class="log-list is-readonly">' +
      list.map((e) => '<li class="log-entry"><div class="log-entry-head"><strong>' + esc(U.fmtDate(U.parseIso(e.date))) + '</strong><span class="muted">' + U.fmtMinutes(Number(e.minutes)) + '</span></div>' + (e.text ? '<p class="small">' + esc(e.text) + '</p>' : '') + '</li>').join('') +
      '</ul></div>'
    );
  }

  /* ---------- Dashboard: log practice without opening the assignment ---------- */
  function openLogs() {
    return App.data.assignments.filter((a) => a.submit.includes('log') && (U.statusOf(a) === 'open' || U.statusOf(a) === 'draft'));
  }
  let widgetPick = null;
  const widget = {
    id: 'practice-log',
    title: 'Practice log',
    order: 25,
    refreshOn: ['submission'],
    render(el) {
      const logs = openLogs();
      if (!logs.length) {
        el.innerHTML = '<div class="empty-small">No practice logs open right now.</div>';
        return;
      }
      const a = logs.find((x) => x.id === widgetPick) || logs[0];
      const due = App.db.dueDate(a);
      el.innerHTML =
        (logs.length > 1
          ? '<label class="field log-pick"><span>Log for</span><select class="select" data-log-pick>' +
            logs.map((x) => '<option value="' + x.id + '"' + (x === a ? ' selected' : '') + '>' + esc(App.db.course(x.course).short + ': ' + x.title) + '</option>').join('') +
            '</select></label>'
          : '') +
        '<p class="log-widget-for"><span class="dot" style="--c:' + App.db.courseColor(a.course) + '"></span><a href="#/assignment/' + a.id + '">' + esc(App.db.course(a.course).short + ': ' + a.title) + '</a><span class="muted small"> · ' + esc(U.fmtDueIn(due)) + '</span></p>' +
        '<p class="muted small">' + U.fmtMinutes(total(entries(a.id), 'week')) + ' this week</p>' +
        quickAddHTML(a, true);
      const pick = el.querySelector('[data-log-pick]');
      if (pick)
        pick.addEventListener('change', () => {
          widgetPick = pick.value;
          widget.render(el);
        });
      wireQuickAdd(el.querySelector('[data-log-add]'), a, () => {
        if (document.body.contains(el)) widget.render(el);
      });
    },
  };
  App.addDashboardWidget(widget);

  App.practiceLog = { entries, ready, problem, editorHTML, wireEditor, receiptHTML, total };
})();
