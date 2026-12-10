/* =====================================================================
   rowe/planner.js  ·  OWNER: Rowe

   Tonight's study plan (PRD PLN-1 to PLN-4).
   The student says how much time they have; the planner picks and
   orders work using clear rules, and says WHY each item is there.
   - Missing and soon-due work first, then bigger point values
   - Big projects are split into steps: one step per night
   - In-class tests become "study for" sessions
   - Personal to-dos (Logan's App.todos) can be included
   - The student can drag in break blocks (10 min to start, with a
     slider up to the length of the top task)
   - Every-day classes (nathan/daily-classes.js) show as fixed blocks
   Real AI can replace the rules later through rowe/planner-ai.js.

   Public:  App.planner.buildPlan(minutes, includeTodos)
            App.planner.getTonightPlan()
   Fires:   App.emit('planner') when an item is checked off
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const todayKey = () => U.isoDate(new Date());

  function prefs() {
    return App.store.get('planner');
  }

  function dueReason(due) {
    const days = U.dayDiff(new Date(), due);
    if (due < new Date()) return 'Past due';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    if (days < 7) return 'Due ' + U.DAYS_LONG[due.getDay()];
    return 'Due ' + U.fmtDate(due);
  }

  function urgency(hours, missing) {
    if (missing) return 75; // below due-today, so tonight's deadlines come first
    if (hours <= 24) return 85;
    if (hours <= 48) return 65;
    if (hours <= 72) return 50;
    if (hours <= 168) return 30;
    return 15;
  }

  /* Everything that could be worked on tonight */
  function candidates(includeTodos) {
    const now = new Date();
    const done = prefs().done;
    const today = todayKey();
    const items = [];

    App.data.assignments.forEach((a) => {
      const st = U.statusOf(a);
      const due = App.db.dueDate(a);
      const hours = (due - now) / 3600000;
      const c = App.db.course(a.course);
      const base = { course: a.course, courseShort: c.short, due, href: '#/assignment/' + a.id, assignmentId: a.id };

      // In-class tests and quizzes -> study sessions in the 7 days before
      if (!a.submit.length) {
        if (st !== 'open' || hours > 168 || hours < 0) return;
        const key = a.id + '@' + today;
        items.push(Object.assign({}, base, {
          key, kind: 'study', title: 'Study for ' + a.title, minutes: Math.min(45, a.minutes || 30),
          score: urgency(hours, false) + Math.min(a.points, 100) / 5 - 5,
          reasons: [dueReason(due).replace('Due', 'In class'), a.points + ' points'],
          done: done[key] === today,
        }));
        return;
      }

      if (!['open', 'draft', 'missing'].includes(st)) return;
      if (hours > 24 * 14) return; // more than two weeks away
      const missing = st === 'missing';
      const reasons = [missing ? 'Missing' : dueReason(due)];
      if (a.points >= 50) reasons.push('Worth ' + a.points + ' points');
      if (st === 'draft') reasons.push('Draft started');
      const score = urgency(hours, missing) + Math.min(a.points, 100) / 5 + (st === 'draft' ? 4 : 0);

      // Big projects with steps: tonight's step only
      if (a.steps && a.minutes > 60) {
        const stepMinutes = Math.max(15, Math.round(a.minutes / a.steps.length / 5) * 5);
        const i = a.steps.findIndex((_, n) => !done[a.id + '#' + n] || done[a.id + '#' + n] === today);
        if (i === -1) {
          // every step done: just submit it
          const key = a.id + '@' + today;
          items.push(Object.assign({}, base, { key, kind: 'assignment', title: 'Turn in: ' + a.title, minutes: 10, score: score + 5, reasons: reasons.concat('All steps done'), done: done[key] === today }));
          return;
        }
        const key = a.id + '#' + i;
        items.push(Object.assign({}, base, {
          key, kind: 'step', title: a.title, step: a.steps[i], stepLabel: 'Step ' + (i + 1) + ' of ' + a.steps.length,
          minutes: stepMinutes, score, reasons: reasons.concat('Split into steps'), done: done[key] === today,
        }));
        return;
      }

      const key = a.id + '@' + today;
      items.push(Object.assign({}, base, { key, kind: 'assignment', title: a.title, minutes: a.minutes || 30, score, reasons, done: done[key] === today }));
    });

    if (includeTodos && App.todos) {
      App.todos.getAll().forEach((t) => {
        const key = 'todo:' + t.id;
        const doneTonight = done[key] === today;
        if (t.done && !doneTonight) return;
        const date = t.date ? U.parseIso(t.date) : null;
        if (date && U.dayDiff(new Date(), date) > 7) return;
        const hours = date ? (U.addDays(date, 1) - now) / 3600000 : 24 * 10;
        const diff = date ? U.dayDiff(now, date) : null;
        const when = diff === null ? 'No date' : diff < 0 ? 'Overdue' : diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : U.fmtDay(date);
        items.push({
          key, kind: 'todo', todoId: t.id, title: t.title, course: t.course, courseShort: t.course ? App.db.course(t.course).short : 'Personal',
          due: date, href: '#/todos', minutes: t.minutes || 15, score: urgency(hours, hours < 0) - 10,
          reasons: ['Your to-do', when],
          done: doneTonight,
        });
      });
    }
    return items.sort((a, b) => b.score - a.score);
  }

  /* Fill the time the student has, most important first */
  function buildPlan(minutes, includeTodos) {
    const all = candidates(includeTodos);
    const plan = [];
    const later = [];
    let used = 0;
    all.forEach((item) => {
      if (used + item.minutes <= minutes || (!plan.length && item.minutes > minutes)) {
        plan.push(item);
        used += item.minutes;
      } else later.push(item);
    });
    return { items: plan, later, used, minutes };
  }

  function getTonightPlan() {
    const p = prefs();
    return buildPlan(p.minutes, p.includeTodos);
  }

  function toggleDone(item, checked) {
    App.store.update('planner', (p) => {
      if (checked) p.done[item.key] = todayKey();
      else delete p.done[item.key];
    });
    if (item.kind === 'todo' && App.todos) App.todos.update(item.todoId, { done: checked });
    App.emit('planner');
  }

  /* ---------- Page ---------- */
  function startTime() {
    const d = new Date();
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    if (d.getHours() < 15) d.setHours(15, 0, 0, 0); // after school
    return d;
  }

  /* ---------- Break blocks (saved for today only) ---------- */
  function todaysBreaks() {
    const b = prefs().breaks;
    return b && b.date === todayKey() ? b.list.slice() : [];
  }
  function saveBreaks(list) {
    App.store.update('planner', (p) => {
      p.breaks = { date: todayKey(), list };
    });
    App.emit('planner');
  }
  /* The longest a break can be: the length of the top task in the plan */
  function maxBreak(plan) {
    return Math.max(5, plan.items.length ? plan.items[0].minutes : 10);
  }
  function addBreak(afterKey) {
    const list = todaysBreaks();
    list.push({ id: 'b' + Date.now().toString(36), afterKey, minutes: 10 });
    saveBreaks(list);
  }
  function moveBreak(id, afterKey) {
    const list = todaysBreaks();
    const i = list.findIndex((b) => b.id === id);
    if (i === -1) return;
    const [b] = list.splice(i, 1);
    b.afterKey = afterKey;
    list.push(b);
    saveBreaks(list);
  }

  /* Plan items with breaks slotted in where the student dropped them */
  function withBreaks(plan) {
    const max = maxBreak(plan);
    const keys = plan.items.map((i) => i.key);
    const breaks = todaysBreaks().map((b) => Object.assign({}, b, { kind: 'break', minutes: Math.min(b.minutes, max) }));
    const after = (k) => breaks.filter((b) => b.afterKey === k);
    // breaks whose task left the plan go to the end
    const lost = breaks.filter((b) => b.afterKey && !keys.includes(b.afterKey));
    const out = after('');
    plan.items.forEach((item) => {
      out.push(item);
      after(item.key).forEach((b) => out.push(b));
    });
    return out.concat(lost);
  }

  /* ---------- Every-day classes (Period 0 and friends) ---------- */
  function atClock(day, hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(day);
    d.setHours(h, m, 0, 0);
    return d;
  }
  function dailyCourses() {
    return App.data.courses.filter((c) => c.day === 'A/B' && c.start && c.end);
  }
  /* Classes that fall inside tonight's plan window are fixed blocks in the timeline.
     The rest (like a before-school class) show as "next school day" rows. */
  function dailyBlocks(planStart) {
    const today = new Date();
    const schoolToday = !!App.db.dayType(today).type;
    const inPlan = [];
    const upcoming = [];
    dailyCourses().forEach((c) => {
      const end = atClock(today, c.end);
      if (schoolToday && end > planStart) {
        inPlan.push({ course: c, start: atClock(today, c.start), end });
        return;
      }
      for (let i = 1; i < 21; i++) {
        const d = U.addDays(today, i);
        if (App.db.dayType(d).type) {
          upcoming.push({ course: c, start: atClock(d, c.start), end: atClock(d, c.end) });
          break;
        }
      }
    });
    return { inPlan: inPlan.sort((a, b) => a.start - b.start), upcoming: upcoming.sort((a, b) => a.start - b.start) };
  }

  function fixedHTML(block, when) {
    const c = block.course;
    const mins = Math.round((block.end - block.start) / 60000);
    return (
      '<li class="plan-item plan-fixed" style="--c:' + App.db.courseColor(c.id) + '">' +
      '<span class="plan-time">' + (when ? '<small>' + esc(when) + '</small>' : '') + U.fmtTime(block.start) + '</span>' +
      '<span class="plan-fixed-icon">' + icon('calendar', 18) + '</span>' +
      '<div class="plan-body"><a class="plan-title" href="#/course/' + c.id + '">' + esc(c.name) + '</a>' +
      '<div class="plan-reasons"><span class="plan-course"><span class="dot"></span>Period ' + c.slot + ' A/B day</span><span class="reason">Every school day</span>' + (c.room && c.room !== '—' ? '<span class="reason">Room ' + esc(c.room) + '</span>' : '') + '</div></div>' +
      '<span class="plan-minutes">' + U.fmtMinutes(mins) + '</span>' +
      '</li>'
    );
  }

  function breakHTML(b, at, max) {
    return (
      '<li class="plan-item plan-break" draggable="true" data-break-id="' + esc(b.id) + '" data-after="' + esc(b.afterKey) + '">' +
      '<span class="plan-time">' + at + '</span>' +
      '<span class="plan-grip" title="Drag to move">' + icon('grip', 18) + '</span>' +
      '<div class="plan-body"><span class="plan-title">Break</span>' +
      '<label class="break-length"><span class="sr-only">Break length</span><input type="range" min="5" max="' + max + '" step="5" value="' + b.minutes + '" data-break-range="' + esc(b.id) + '"></label>' +
      '<div class="muted small">Up to ' + U.fmtMinutes(max) + ', the length of your top task</div></div>' +
      '<span class="plan-break-side"><span class="plan-minutes" data-break-label="' + esc(b.id) + '">' + U.fmtMinutes(b.minutes) + '</span>' +
      '<button class="btn-icon btn-small" data-break-remove="' + esc(b.id) + '" aria-label="Remove break">' + icon('x', 16) + '</button></span>' +
      '</li>'
    );
  }

  function planHTML(plan) {
    let t = startTime();
    if (!plan.items.length) return '<div class="card empty-small">Nothing to plan. You’re all caught up!</div>';
    const max = maxBreak(plan);
    const daily = dailyBlocks(t);
    const fixed = daily.inPlan.slice();
    let html = '';
    // Place any class that starts before this entry would finish
    const placeFixed = (minutes) => {
      while (fixed.length && fixed[0].start < new Date(t.getTime() + minutes * 60000)) {
        const f = fixed.shift();
        html += fixedHTML(f);
        if (f.end > t) t = new Date(f.end);
      }
    };
    withBreaks(plan).forEach((item) => {
      placeFixed(item.minutes);
      const at = U.fmtTime(t);
      t = new Date(t.getTime() + item.minutes * 60000);
      if (item.kind === 'break') {
        html += breakHTML(item, at, max);
        return;
      }
      const color = item.course ? App.db.courseColor(item.course) : 'var(--text-faint)';
      html +=
        '<li class="plan-item' + (item.done ? ' is-done' : '') + '" data-item-key="' + esc(item.key) + '" style="--c:' + color + '">' +
        '<span class="plan-time">' + at + '</span>' +
        '<label class="plan-check"><input type="checkbox" data-plan-key="' + esc(item.key) + '"' + (item.done ? ' checked' : '') + '><span class="sr-only">Done</span></label>' +
        '<div class="plan-body"><a class="plan-title" href="' + item.href + '">' + esc(item.title) + '</a>' +
        (item.step ? '<div class="plan-step"><strong>' + esc(item.stepLabel) + ':</strong> ' + esc(item.step) + '</div>' : '') +
        '<div class="plan-reasons"><span class="plan-course"><span class="dot"></span>' + esc(item.courseShort) + '</span>' + item.reasons.map((r) => '<span class="reason">' + esc(r) + '</span>').join('') + '</div></div>' +
        '<span class="plan-minutes">' + U.fmtMinutes(item.minutes) + '</span>' +
        '</li>';
    });
    placeFixed(Infinity);
    const upcoming = daily.upcoming.map((b) => fixedHTML(b, U.fmtDay(b.start))).join('');
    return (
      '<ol class="plan-list" data-plan-list>' + html + '</ol>' +
      (upcoming ? '<h2 class="section-title">Every-day classes</h2><ol class="plan-list">' + upcoming + '</ol>' : '')
    );
  }

  function breakSourceHTML(plan) {
    if (!plan.items.length) return '';
    return (
      '<div class="break-source">' +
      '<button class="break-chip" draggable="true" data-break-new title="Drag into your plan, or click to add one after your first task">' + icon('grip', 16) + 'Break · 10 min</button>' +
      '<span class="muted small">Breaks matter. Drag one into your plan, or click it to add one after your first task.</span>' +
      '</div>'
    );
  }

  /* Drag and drop for break blocks */
  function wireBreaks(el, plan) {
    const list = el.querySelector('[data-plan-list]');
    if (!list) return;
    const keys = plan.items.map((i) => i.key);
    let dragging = null; // 'new' or a break id

    const clearMarks = () => list.querySelectorAll('.drop-before, .drop-after').forEach((n) => n.classList.remove('drop-before', 'drop-after'));
    const target = (e) => {
      const li = e.target.closest('.plan-item:not(.plan-fixed)');
      if (!li || !list.contains(li)) return null;
      const r = li.getBoundingClientRect();
      return { li, before: e.clientY < r.top + r.height / 2 };
    };
    /* Which task the break should follow ('' = before everything) */
    const afterKeyFor = ({ li, before }) => {
      if (li.dataset.breakId) return li.dataset.after || '';
      const i = keys.indexOf(li.dataset.itemKey);
      if (!before) return li.dataset.itemKey;
      return i > 0 ? keys[i - 1] : '';
    };

    const startDrag = (e, what) => {
      dragging = what;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'break');
      list.classList.add('is-dragging');
    };
    const endDrag = () => {
      dragging = null;
      clearMarks();
      list.classList.remove('is-dragging');
    };

    const chip = el.querySelector('[data-break-new]');
    if (chip) {
      chip.addEventListener('dragstart', (e) => startDrag(e, 'new'));
      chip.addEventListener('dragend', endDrag);
      chip.addEventListener('click', () => {
        addBreak(keys[0] || '');
        App.router.refresh();
      });
    }
    list.querySelectorAll('[data-break-id]').forEach((li) => {
      li.addEventListener('dragstart', (e) => {
        if (e.target.closest('input')) return e.preventDefault(); // dragging the slider, not the block
        startDrag(e, li.dataset.breakId);
      });
      li.addEventListener('dragend', endDrag);
    });
    list.addEventListener('dragover', (e) => {
      if (!dragging) return;
      const t = target(e);
      if (!t) return;
      e.preventDefault();
      clearMarks();
      t.li.classList.add(t.before ? 'drop-before' : 'drop-after');
    });
    list.addEventListener('dragleave', (e) => {
      if (!list.contains(e.relatedTarget)) clearMarks();
    });
    list.addEventListener('drop', (e) => {
      if (!dragging) return;
      e.preventDefault();
      const t = target(e);
      const what = dragging;
      endDrag();
      if (!t) return;
      const afterKey = afterKeyFor(t);
      if (what === 'new') addBreak(afterKey);
      else moveBreak(what, afterKey);
      App.router.refresh();
    });

    // Length slider and remove button on each break
    list.querySelectorAll('[data-break-range]').forEach((range) => {
      const id = range.dataset.breakRange;
      range.addEventListener('input', () => {
        list.querySelector('[data-break-label="' + id + '"]').textContent = U.fmtMinutes(Number(range.value));
      });
      range.addEventListener('change', () => {
        saveBreaks(todaysBreaks().map((b) => (b.id === id ? Object.assign(b, { minutes: Number(range.value) }) : b)));
        App.router.refresh();
      });
    });
    list.querySelectorAll('[data-break-remove]').forEach((btn) =>
      btn.addEventListener('click', () => {
        saveBreaks(todaysBreaks().filter((b) => b.id !== btn.dataset.breakRemove));
        App.router.refresh();
      })
    );
  }

  function render(el) {
    const p = prefs();
    const plan = buildPlan(p.minutes, p.includeTodos);
    const doneCount = plan.items.filter((i) => i.done).length;
    const breakMinutes = withBreaks(plan)
      .filter((i) => i.kind === 'break')
      .reduce((sum, b) => sum + b.minutes, 0);
    el.innerHTML =
      '<div class="page-header"><div><h1>Tonight’s plan</h1><p class="muted">Tell it how much time you have. It picks what matters most and explains why.</p></div>' +
      '<span class="sim-note">' + icon('sparkle', 14) + (App.plannerAI && App.plannerAI.enabled ? 'AI planner' : 'Smart rules · real AI coming soon') + '</span></div>' +

      '<section class="card planner-controls">' +
      '<div class="time-picker"><label class="label" for="plan-minutes">Time tonight</label>' +
      '<div class="time-value" data-minutes-label>' + U.fmtMinutes(p.minutes) + '</div>' +
      '<input id="plan-minutes" type="range" min="30" max="240" step="15" value="' + p.minutes + '" data-minutes>' +
      '<div class="chip-row">' + [30, 60, 90, 120, 180].map((m) => '<button class="chip" data-quick="' + m + '" aria-pressed="' + (p.minutes === m) + '">' + U.fmtMinutes(m) + '</button>').join('') + '</div></div>' +
      '<label class="toggle"><input type="checkbox" data-include-todos ' + (p.includeTodos ? 'checked' : '') + '><span></span>Include my to-dos</label>' +
      '</section>' +

      '<div class="plan-summary"><strong>' + U.plural(plan.items.length, 'task') + '</strong> · ' + U.fmtMinutes(plan.used) + ' of ' + U.fmtMinutes(p.minutes) +
      (breakMinutes ? ' · plus ' + U.fmtMinutes(breakMinutes) + ' of breaks' : '') +
      (doneCount ? ' · <span class="text-success">' + doneCount + ' done</span>' : '') +
      '<div class="plan-meter"><span style="width:' + Math.min(100, Math.round((plan.used / p.minutes) * 100)) + '%"></span></div></div>' +
      breakSourceHTML(plan) +
      planHTML(plan) +

      (plan.later.length
        ? '<h2 class="section-title">Doesn’t fit tonight (' + plan.later.length + ')</h2><div class="card card-flush"><ul class="later-list">' +
          plan.later.map((i) => '<li style="--c:' + (i.course ? App.db.courseColor(i.course) : 'var(--text-faint)') + '"><span class="dot"></span><a href="' + i.href + '">' + esc(i.title) + (i.step ? ': ' + esc(i.step) : '') + '</a><span class="muted small">' + esc(i.reasons[0]) + ' · ' + U.fmtMinutes(i.minutes) + '</span></li>').join('') +
          '</ul></div>'
        : '') +

      '<details class="card how-it-works"><summary><strong>How the planner decides</strong></summary><ol>' +
      '<li>Work due today or tomorrow comes first, then missing work, then everything else by due date.</li>' +
      '<li>Bigger point values move up the list.</li>' +
      '<li>Projects with steps get one step per night, so they don’t pile up.</li>' +
      '<li>In-class tests in the next week get a study session.</li>' +
      '<li>Locked and already-submitted work is never included.</li>' +
      '<li>It fills your time in that order, and the rest goes under “Doesn’t fit tonight.”</li>' +
      '<li>Breaks you drag in move the times later but never push a task out of your plan.</li>' +
      '<li>Every-day classes, like Period 0, show as fixed blocks you plan around.</li>' +
      '</ol><p class="muted small">These are fixed rules, not AI yet. A real AI planner can plug in later without changing this page.</p></details>';

    const save = (patch) => {
      App.store.update('planner', (pr) => Object.assign(pr, patch));
      App.emit('planner');
      App.router.refresh();
    };
    const range = el.querySelector('[data-minutes]');
    range.addEventListener('input', () => {
      el.querySelector('[data-minutes-label]').textContent = U.fmtMinutes(Number(range.value));
    });
    range.addEventListener('change', () => save({ minutes: Number(range.value) }));
    el.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => save({ minutes: Number(b.dataset.quick) })));
    el.querySelector('[data-include-todos]').addEventListener('change', (e) => save({ includeTodos: e.target.checked }));
    wireBreaks(el, plan);
    el.querySelectorAll('[data-plan-key]').forEach((box) =>
      box.addEventListener('change', () => {
        const item = plan.items.find((i) => i.key === box.dataset.planKey);
        toggleDone(item, box.checked);
        App.router.refresh();
      })
    );

    // Optional real AI (off by default; see rowe/planner-ai.js)
    if (App.plannerAI && App.plannerAI.enabled) {
      App.plannerAI
        .getPlan({
          minutes: p.minutes,
          now: new Date().toISOString(),
          tasks: candidates(p.includeTodos).map((i) => ({ id: i.key, title: i.title, course: i.courseShort, dueISO: i.due ? i.due.toISOString() : null, minutes: i.minutes, reasons: i.reasons })),
        })
        .then((ai) => {
          if (ai && ai.summary) App.toast(ai.summary, { title: 'AI planner' });
        });
    }
  }

  App.router.register('/planner', { title: 'Planner', nav: 'planner', render });

  /* ---------- Dashboard widget ---------- */
  App.addDashboardWidget({
    id: 'planner',
    title: 'Tonight’s plan',
    order: 20,
    link: { href: '#/planner', label: 'Open planner' },
    refreshOn: ['todos', 'submission', 'planner'],
    render(el) {
      const plan = getTonightPlan();
      if (!plan.items.length) {
        el.innerHTML = '<div class="empty-small">Nothing to plan tonight. Enjoy the break!</div>';
        return;
      }
      el.innerHTML =
        '<ul class="feed-list">' +
        plan.items
          .slice(0, 4)
          .map(
            (i) =>
              '<li><a class="feed-item' + (i.done ? ' is-done' : '') + '" href="' + i.href + '" style="--c:' + (i.course ? App.db.courseColor(i.course) : 'var(--text-faint)') + '"><span class="dot"></span><span class="feed-text"><span class="feed-title">' + esc(i.step ? i.title + ': ' + i.step : i.title) + '</span><span class="muted small">' + esc(i.reasons.join(' · ')) + '</span></span><span class="muted small nowrap">' + U.fmtMinutes(i.minutes) + '</span></a></li>'
          )
          .join('') +
        '</ul><p class="muted small widget-foot">' + U.plural(plan.items.length, 'task') + ' · ' + U.fmtMinutes(plan.used) + ' of your ' + U.fmtMinutes(plan.minutes) + '</p>';
    },
  });

  App.planner = { buildPlan, getTonightPlan, candidates };
})();
