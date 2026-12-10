/* =====================================================================
   rowe/assignments-list.js  ·  OWNER: Rowe

   The Assignments page (PRD ASG-1 to ASG-4): work from every course,
   grouped by what needs attention, with filters.
   Locked work stays out of the to-do groups and sits in a collapsed
   "Locked" group with its unlock date (ASG-3).

   Public:  App.assignments.rowHTML(assignment)
            (Nathan's course pages use it so rows match everywhere)
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const TYPE_ICON = { assignment: 'file', quiz: 'checkSquare', discussion: 'message', project: 'star', lab: 'sparkle' };
  const filters = { text: '', course: 'all', status: 'all' };

  function rowHTML(a) {
    const st = U.statusOf(a);
    const c = App.db.course(a.course);
    let when;
    if (st === 'locked') {
      const u = App.db.unlockDate(a);
      when = 'Opens ' + U.fmtDayInline(u) + ' at ' + U.fmtTime(u);
    } else {
      when = U.fmtDue(App.db.dueDate(a));
    }
    const score = st === 'graded' ? '<span class="asg-score">' + a.given.score + '/' + a.points + '</span>' : '<span class="asg-points">' + a.points + ' pts</span>';
    return (
      '<a class="asg-row asg-' + st + '" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '">' +
      '<span class="asg-icon">' + icon(st === 'locked' ? 'lock' : TYPE_ICON[a.type] || 'file', 18) + '</span>' +
      '<span class="asg-main"><span class="asg-title">' + esc(a.title) + '</span>' +
      '<span class="asg-meta"><span class="dot"></span>' + esc(c.short) + ' · ' + esc(when) + (a.submit.length ? '' : ' · in class') + '</span></span>' +
      '<span class="asg-side">' + score + U.statusBadge(a, st) + '</span>' +
      '</a>'
    );
  }

  function groups() {
    const now = new Date();
    const weekEnd = U.addDays(U.startOfDay(now), 8);
    const text = filters.text.trim().toLowerCase();
    const list = App.data.assignments.filter((a) => {
      if (filters.course !== 'all' && a.course !== filters.course) return false;
      if (text) {
        const c = App.db.course(a.course);
        const hay = (a.title + ' ' + c.name + ' ' + c.short + ' ' + a.module).toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    });
    const byDue = (a, b) => App.db.dueDate(a) - App.db.dueDate(b);
    const withStatus = (keys) => list.filter((a) => keys.includes(U.statusOf(a)));
    const todo = withStatus(['open', 'draft']).sort(byDue);

    const all = [
      { id: 'missing', title: 'Missing', filter: ['all', 'todo', 'missing'], items: withStatus(['missing']).sort(byDue) },
      { id: 'week', title: 'Due this week', filter: ['all', 'todo'], items: todo.filter((a) => App.db.dueDate(a) < weekEnd) },
      { id: 'later', title: 'Upcoming', filter: ['all', 'todo'], items: todo.filter((a) => App.db.dueDate(a) >= weekEnd) },
      { id: 'submitted', title: 'Submitted', filter: ['all', 'submitted'], items: withStatus(['submitted', 'late']).sort(byDue).reverse() },
      { id: 'graded', title: 'Graded', filter: ['all', 'graded'], items: withStatus(['graded']).sort(byDue).reverse() },
      { id: 'excused', title: 'Excused', filter: ['all'], items: withStatus(['excused']) },
      { id: 'locked', title: 'Locked', filter: ['all'], items: withStatus(['locked']).sort(byDue), collapsed: true },
    ];
    return all.filter((g) => g.filter.includes(filters.status) && g.items.length);
  }

  function renderList(container) {
    const gs = groups();
    if (!gs.length) {
      container.innerHTML = '<div class="card empty-small">No assignments match these filters.</div>';
      return;
    }
    container.innerHTML = gs
      .map((g) => {
        const rows = '<div class="card card-flush row-list">' + g.items.map(rowHTML).join('') + '</div>';
        if (g.collapsed) {
          return '<details class="asg-group"><summary class="section-title">' + icon('lock', 14) + ' ' + esc(g.title) + ' (' + g.items.length + ') <span class="muted small">opens later</span></summary>' + rows + '</details>';
        }
        return '<section class="asg-group"><h2 class="section-title group-' + g.id + '">' + esc(g.title) + ' (' + g.items.length + ')</h2>' + rows + '</section>';
      })
      .join('');
  }

  function render(el) {
    const all = App.data.assignments;
    const missing = all.filter((a) => U.statusOf(a) === 'missing').length;
    const weekEnd = U.addDays(U.startOfDay(new Date()), 8);
    const thisWeek = all.filter((a) => ['open', 'draft'].includes(U.statusOf(a)) && App.db.dueDate(a) < weekEnd).length;

    const chips = [
      ['all', 'All'],
      ['todo', 'To do'],
      ['missing', 'Missing'],
      ['submitted', 'Submitted'],
      ['graded', 'Graded'],
    ];
    el.innerHTML =
      '<div class="page-header"><div><h1>Assignments</h1><p class="muted">' + U.plural(thisWeek, 'assignment') + ' due this week' + (missing ? ' · <span class="text-danger">' + missing + ' missing</span>' : '') + '</p></div></div>' +
      '<div class="asg-filters">' +
      '<label class="asg-search">' + icon('search', 18) + '<input class="input" type="search" placeholder="Filter by title or class" value="' + esc(filters.text) + '" data-filter-text aria-label="Filter assignments"></label>' +
      '<select class="select select-auto" data-filter-course aria-label="Course"><option value="all">All courses</option>' +
      App.data.courses.map((c) => '<option value="' + c.id + '"' + (filters.course === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') +
      '</select>' +
      '<div class="chip-row" role="group" aria-label="Status">' +
      chips.map(([id, label]) => '<button class="chip" data-filter-status="' + id + '" aria-pressed="' + (filters.status === id) + '">' + label + '</button>').join('') +
      '</div></div>' +
      '<div data-list></div>';

    const list = el.querySelector('[data-list]');
    renderList(list);

    el.querySelector('[data-filter-text]').addEventListener(
      'input',
      U.debounce((e) => {
        filters.text = e.target.value;
        renderList(list);
      }, 120)
    );
    el.querySelector('[data-filter-course]').addEventListener('change', (e) => {
      filters.course = e.target.value;
      renderList(list);
    });
    el.querySelectorAll('[data-filter-status]').forEach((b) =>
      b.addEventListener('click', () => {
        filters.status = b.dataset.filterStatus;
        el.querySelectorAll('[data-filter-status]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderList(list);
      })
    );
  }

  App.router.register('/assignments', { title: 'Assignments', nav: 'assignments', render });

  App.assignments = { rowHTML };
})();
