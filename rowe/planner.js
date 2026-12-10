/* =====================================================================
   rowe/planner.js  ·  OWNER: Rowe

   Tonight's study plan (PRD PLN-1 to PLN-4).
   The student says how much time they have; the planner picks and
   orders work using clear rules, and says WHY each item is there.
   - Missing and soon-due work first, then bigger point values
   - Big projects are split into steps: one step per night
   - In-class tests become "study for" sessions
   - Personal to-dos (Logan's App.todos) can be included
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

  function planHTML(plan) {
    let t = startTime();
    if (!plan.items.length) return '<div class="card empty-small">Nothing to plan. You’re all caught up!</div>';
    return (
      '<ol class="plan-list">' +
      plan.items
        .map((item) => {
          const at = U.fmtTime(t);
          t = new Date(t.getTime() + item.minutes * 60000);
          const color = item.course ? App.db.courseColor(item.course) : 'var(--text-faint)';
          return (
            '<li class="plan-item' + (item.done ? ' is-done' : '') + '" style="--c:' + color + '">' +
            '<span class="plan-time">' + at + '</span>' +
            '<label class="plan-check"><input type="checkbox" data-plan-key="' + esc(item.key) + '"' + (item.done ? ' checked' : '') + '><span class="sr-only">Done</span></label>' +
            '<div class="plan-body"><a class="plan-title" href="' + item.href + '">' + esc(item.title) + '</a>' +
            (item.step ? '<div class="plan-step"><strong>' + esc(item.stepLabel) + ':</strong> ' + esc(item.step) + '</div>' : '') +
            '<div class="plan-reasons"><span class="plan-course"><span class="dot"></span>' + esc(item.courseShort) + '</span>' + item.reasons.map((r) => '<span class="reason">' + esc(r) + '</span>').join('') + '</div></div>' +
            '<span class="plan-minutes">' + U.fmtMinutes(item.minutes) + '</span>' +
            '</li>'
          );
        })
        .join('') +
      '</ol>'
    );
  }

  function render(el) {
    const p = prefs();
    const plan = buildPlan(p.minutes, p.includeTodos);
    const doneCount = plan.items.filter((i) => i.done).length;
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
      (doneCount ? ' · <span class="text-success">' + doneCount + ' done</span>' : '') +
      '<div class="plan-meter"><span style="width:' + Math.min(100, Math.round((plan.used / p.minutes) * 100)) + '%"></span></div></div>' +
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
