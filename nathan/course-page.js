/* =====================================================================
   nathan/course-page.js  ·  OWNER: Nathan

   Every course uses the same tabs in the same order (PRD CRS-1, CRS-2):
     Home · Modules · Assignments · Grades · Syllabus · Resources
   Link format:  #/course/calc            (Home)
                 #/course/calc/modules    (any tab)

   Uses Rowe's App.assignments.rowHTML() for assignment rows when it
   exists, so rows look the same everywhere.
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const TABS = [
    { id: 'home', label: 'Home' },
    { id: 'modules', label: 'Modules' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'grades', label: 'Grades' },
    { id: 'syllabus', label: 'Syllabus' },
    { id: 'resources', label: 'Resources' },
  ];

  const TYPE_ICON = { assignment: 'file', quiz: 'checkSquare', discussion: 'message', project: 'star', lab: 'sparkle' };

  /* Row for one assignment: Rowe's version if available, else a simple one */
  function row(a) {
    if (App.assignments && App.assignments.rowHTML) return App.assignments.rowHTML(a);
    return '<a class="simple-row" href="#/assignment/' + a.id + '">' + esc(a.title) + ' ' + U.statusBadge(a) + '</a>';
  }

  function homeTab(c) {
    const upcoming = App.db
      .assignmentsFor(c.id)
      .filter((a) => U.isActionable(a))
      .sort((a, b) => App.db.dueDate(a) - App.db.dueDate(b))
      .slice(0, 5);
    const news = App.db.announcementsFor(c.id).sort((a, b) => App.db.when(b.posted) - App.db.when(a.posted));
    return (
      '<div class="course-home">' +
      '<section class="card"><div class="card-header"><h2>Coming up</h2><a class="small" href="#/course/' + c.id + '/assignments">All</a></div>' +
      (upcoming.length ? '<div class="row-list">' + upcoming.map(row).join('') + '</div>' : '<div class="empty-small">Nothing due right now.</div>') +
      '</section>' +
      '<section class="card"><div class="card-header"><h2>Announcements</h2></div>' +
      (news.length
        ? news.map((n) => '<article class="announcement"><h3>' + esc(n.title) + '</h3><p class="muted small">' + esc(U.fmtDay(App.db.when(n.posted))) + ' · ' + esc(c.teacher) + '</p><p>' + esc(n.body) + '</p></article>').join('')
        : '<div class="empty-small">No announcements.</div>') +
      '</section></div>'
    );
  }

  function modulesTab(c) {
    return c.modules
      .map((m) => {
        const items = App.db.assignmentsFor(c.id).filter((a) => a.module === m);
        return (
          '<details class="card module" open><summary><span class="module-title">' + esc(m) + '</span><span class="muted small">' + U.plural(items.length, 'item') + '</span>' + icon('chevronDown', 18) + '</summary>' +
          (items.length
            ? '<ul class="module-items">' +
              items
                .map((a) => {
                  const st = U.statusOf(a);
                  const locked = st === 'locked';
                  const meta = locked ? 'Opens ' + U.fmtDayInline(App.db.unlockDate(a)) + ' at ' + U.fmtTime(App.db.unlockDate(a)) : U.fmtDue(App.db.dueDate(a)) + ' · ' + a.points + ' pts';
                  return (
                    '<li><a class="module-item' + (locked ? ' is-locked' : '') + '" href="#/assignment/' + a.id + '">' +
                    icon(locked ? 'lock' : TYPE_ICON[a.type] || 'file', 18) +
                    '<span class="module-item-text"><span>' + esc(a.title) + '</span><span class="muted small">' + esc(meta) + '</span></span>' +
                    U.statusBadge(a, st) + '</a></li>'
                  );
                })
                .join('') +
              '</ul>'
            : '<div class="empty-small">Nothing posted yet.</div>') +
          '</details>'
        );
      })
      .join('');
  }

  function assignmentsTab(c) {
    const all = App.db.assignmentsFor(c.id).sort((a, b) => App.db.dueDate(a) - App.db.dueDate(b));
    const groups = [
      { title: 'To do', items: all.filter((a) => U.isActionable(a)) },
      { title: 'Submitted and graded', items: all.filter((a) => ['submitted', 'late', 'graded', 'excused'].includes(U.statusOf(a))).reverse() },
      { title: 'Locked', items: all.filter((a) => U.statusOf(a) === 'locked') },
    ];
    return groups
      .filter((g) => g.items.length)
      .map((g) => '<h2 class="section-title">' + esc(g.title) + ' (' + g.items.length + ')</h2><div class="card card-flush row-list">' + g.items.map(row).join('') + '</div>')
      .join('');
  }

  function gradesTab(c) {
    const g = App.db.courseGrade(c.id);
    const graded = App.db
      .assignmentsFor(c.id)
      .filter((a) => ['graded', 'missing', 'excused', 'submitted', 'late'].includes(U.statusOf(a)))
      .sort((a, b) => App.db.dueDate(b) - App.db.dueDate(a));
    return (
      '<div class="grades-top">' +
      '<div class="card grade-big"><span class="muted small">Current grade</span><strong>' + (g.percent == null ? '—' : g.percent.toFixed(1) + '%') + '</strong><span class="grade-letter">' + g.letter + '</span></div>' +
      '<div class="card"><h2>Categories</h2><table class="table"><thead><tr><th>Category</th><th>Weight</th><th>Score</th></tr></thead><tbody>' +
      g.categories.map((cat) => '<tr><td>' + esc(cat.name) + '</td><td>' + cat.weight + '%</td><td>' + (cat.percent == null ? '<span class="muted">No grades yet</span>' : cat.percent.toFixed(1) + '%') + '</td></tr>').join('') +
      '</tbody></table></div></div>' +
      '<div class="card"><h2>Assignments</h2><div class="table-wrap"><table class="table"><thead><tr><th>Assignment</th><th>Due</th><th>Status</th><th>Score</th></tr></thead><tbody>' +
      graded
        .map((a) => {
          const st = U.statusOf(a);
          const score = st === 'graded' ? a.given.score + ' / ' + a.points : st === 'missing' ? '0 / ' + a.points : '— / ' + a.points;
          return '<tr><td><a href="#/assignment/' + a.id + '">' + esc(a.title) + '</a><div class="muted small">' + esc(a.category) + '</div></td><td class="nowrap">' + esc(U.fmtDate(App.db.dueDate(a))) + '</td><td>' + U.statusBadge(a, st) + '</td><td class="nowrap">' + score + '</td></tr>';
        })
        .join('') +
      '</tbody></table></div><p class="muted small">Missing work counts as zero until it is turned in. Excused work doesn’t count.</p></div>'
    );
  }

  function syllabusTab(c) {
    // Syllabus HTML comes from our own dummy data (trusted).
    return '<article class="card prose"><h2>' + esc(c.name) + ' syllabus</h2><p class="muted">' + esc(c.teacher) + ' · Room ' + esc(c.room) + ' · Period ' + App.db.period(c) + ' (' + c.day + ' day)</p>' + c.syllabus + '</article>';
  }

  function resourcesTab(c) {
    return (
      '<div class="card"><h2>Resources</h2><ul class="resource-list">' +
      c.resources
        .map((r) => '<li>' + icon('link', 18) + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' : '<span>' + esc(r.title) + '</span>') + '</li>')
        .join('') +
      '</ul></div>'
    );
  }

  const RENDER = { home: homeTab, modules: modulesTab, assignments: assignmentsTab, grades: gradesTab, syllabus: syllabusTab, resources: resourcesTab };

  App.router.register('/course/:id/:tab?', {
    nav: 'course',
    title: (p) => {
      const c = App.db.course(p.id);
      return c ? c.name : 'Course';
    },
    render(el, params) {
      const c = App.db.course(params.id);
      if (!c) {
        el.innerHTML = '<div class="empty-state"><h1>Course not found</h1><a class="btn" href="#/dashboard">Back to dashboard</a></div>';
        return;
      }
      const tab = RENDER[params.tab] ? params.tab : 'home';
      const g = App.db.courseGrade(c.id);
      el.innerHTML =
        '<header class="course-banner" style="--c:' + App.db.courseColor(c.id) + '">' +
        '<div><p class="course-banner-meta">' + c.day + ' day · Period ' + App.db.period(c) + ' · Room ' + esc(c.room) + '</p>' +
        '<h1>' + esc(c.name) + '</h1><p class="course-banner-teacher">' + esc(c.teacher) + '</p></div>' +
        '<div class="course-banner-grade"><strong>' + (g.percent == null ? '—' : Math.round(g.percent) + '%') + '</strong><span>' + g.letter + '</span></div>' +
        '</header>' +
        '<nav class="tabs course-tabs" aria-label="Course sections">' +
        TABS.map((t) => '<a class="tab" href="#/course/' + c.id + '/' + t.id + '"' + (t.id === tab ? ' aria-selected="true"' : '') + '>' + t.label + '</a>').join('') +
        '</nav>' +
        '<div class="course-content">' + RENDER[tab](c) + '</div>';
    },
  });
})();
