/* =====================================================================
   nathan/dashboard.js  ·  OWNER: Nathan

   The first screen students see (PRD DASH-1 to DASH-7):
   - Greeting, A/B day, current or next class
   - Missing work row
   - "Due Next" strip: one click to any submission page
   - Widgets: course cards, new feedback, announcements, plus widgets
     teammates add with App.addDashboardWidget (planner, to-dos)
   - Customize: show, hide and reorder widgets

   A widget is { id, title, order, wide, link: { href, label },
                 refreshOn: ['todos', ...], render(el) }
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  let editing = false;

  /* ---------- Header ---------- */
  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  function classStatus() {
    const now = new Date();
    const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const today = App.db.scheduleFor(now);
    const current = today.find((s) => hhmm >= s.start && hhmm < s.end);
    if (current) {
      return '<strong>Now:</strong> ' + esc(current.course ? current.course.name : current.label) + ' <span class="muted">until ' + U.fmtClock(current.end) + '</span>';
    }
    const next = today.find((s) => s.start > hhmm && s.course);
    if (next) {
      return '<strong>Next:</strong> ' + esc(next.course.name) + ' <span class="muted">at ' + U.fmtClock(next.start) + ', room ' + esc(next.course.room) + '</span>';
    }
    // After school or no school: find the next school day
    for (let i = 1; i < 21; i++) {
      const d = U.addDays(now, i);
      const t = App.db.dayType(d);
      if (t.type) return '<strong>Next school day:</strong> ' + esc(U.fmtDay(d)) + ' <span class="muted">(' + t.label + ')</span>';
    }
    return '';
  }

  function headerHTML() {
    const today = new Date();
    const day = App.db.dayType(today);
    return (
      '<div class="dash-header">' +
      '<div><p class="muted dash-date">' + esc(U.fmtDate(today, true)) + '</p>' +
      '<h1>' + greeting() + ', ' + esc(App.profile.get().firstName) + '</h1>' +
      '<p class="dash-class">' + classStatus() + '</p></div>' +
      '<div class="dash-day ' + (day.type ? 'day-' + day.type : 'day-off') + '"><span class="dash-day-letter">' + (day.type || '—') + '</span><span>' + esc(day.type ? 'day' : day.label) + '</span></div>' +
      '</div>'
    );
  }

  /* ---------- Missing + Due Next ---------- */
  function missingHTML() {
    const missing = App.data.assignments.filter((a) => U.statusOf(a) === 'missing').sort((a, b) => App.db.dueDate(b) - App.db.dueDate(a));
    if (!missing.length) return '';
    return (
      '<section class="missing-row" aria-label="Missing work">' +
      '<div class="missing-title">' + icon('alert', 18) + '<strong>' + U.plural(missing.length, 'missing assignment') + '</strong></div>' +
      '<div class="missing-list">' +
      missing
        .map(
          (a) =>
            '<a class="missing-item" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '"><span class="dot"></span><span class="truncate">' + esc(a.title) + '</span><span class="muted small">' + esc(U.fmtDay(App.db.dueDate(a))) + '</span></a>'
        )
        .join('') +
      '</div></section>'
    );
  }

  function dueNextHTML() {
    const now = new Date();
    const items = App.data.assignments
      .filter((a) => {
        const st = U.statusOf(a);
        return (st === 'open' || st === 'draft') && App.db.dueDate(a) >= now;
      })
      .sort((a, b) => App.db.dueDate(a) - App.db.dueDate(b))
      .slice(0, 6);

    if (!items.length) {
      return '<section class="due-next"><h2 class="section-title">Due next</h2><div class="card empty-small">Nothing due soon. Nice work!</div></section>';
    }
    return (
      '<section class="due-next" aria-labelledby="due-next-title">' +
      '<div class="row"><h2 class="section-title" id="due-next-title">Due next</h2><span class="spacer"></span><a class="small" href="#/assignments">All assignments</a></div>' +
      '<div class="due-strip">' +
      items
        .map((a) => {
          const due = App.db.dueDate(a);
          const hours = (due - now) / 3600000;
          const urgency = hours < 24 ? 'urgent' : hours < 72 ? 'soon' : '';
          const c = App.db.course(a.course);
          const canSubmit = a.submit.length > 0;
          return (
            '<a class="due-card" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '">' +
            '<span class="due-course"><span class="dot"></span>' + esc(c.short) + '</span>' +
            '<span class="due-title">' + esc(a.title) + '</span>' +
            '<span class="due-when">' + esc(U.fmtDue(due)) + '</span>' +
            '<span class="due-foot"><span class="countdown ' + urgency + '">' + icon('clock', 14) + esc(U.fmtDueIn(due)) + '</span>' +
            (canSubmit ? U.statusBadge(a) : '<span class="badge st-open">In class</span>') +
            '</span></a>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }

  /* ---------- GPA ----------
     Unweighted, standard 4.0 scale (the one Davis School District uses).
     Off by default; students turn it on in Settings > Grades. It only
     shows once every class has a grade. */
  const GPA_POINTS = { A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7, 'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, 'D-': 0.7, F: 0 };

  function gpa() {
    // Every-day classes the student added (nathan/daily-classes.js) have no grades, so they don't count
    const grades = App.data.courses.filter((c) => !c.daily).map((c) => App.db.courseGrade(c.id));
    if (grades.some((g) => g.percent == null)) return null;
    return grades.reduce((sum, g) => sum + GPA_POINTS[g.letter], 0) / grades.length;
  }

  function gpaHTML() {
    if (!App.store.get('settings').showGpa) return '';
    const value = gpa();
    if (value == null) return '';
    return '<div class="gpa-row"><span class="gpa-label">GPA</span><strong class="gpa-value">' + value.toFixed(2) + '</strong><span class="muted small">Unweighted · 4.0 scale · from current grades</span></div>';
  }

  App.addSettingsSection({
    id: 'grades',
    title: 'Grades',
    order: 25,
    render(el) {
      const on = App.store.get('settings').showGpa;
      el.innerHTML =
        '<div class="setting-row"><div><strong>Show my GPA</strong><p class="muted small">Shows your unweighted GPA (4.0 scale) under your classes on the dashboard, once every class has a grade.</p></div>' +
        '<label class="toggle"><input type="checkbox" data-gpa ' + (on ? 'checked' : '') + '><span></span><span class="sr-only">Show my GPA</span></label></div>';
      el.querySelector('[data-gpa]').addEventListener('change', (e) => {
        App.store.update('settings', (s) => {
          s.showGpa = e.target.checked;
        });
        App.toast(e.target.checked ? 'GPA will show on your dashboard.' : 'GPA hidden.', { type: 'success' });
      });
    },
  });

  /* ---------- Built-in widgets ---------- */
  App.addDashboardWidget({
    id: 'courses',
    title: 'My courses',
    order: 10,
    wide: true,
    render(el) {
      el.innerHTML =
        '<div class="course-grid">' +
        App.data.courses
          .map((c) => {
            const grade = App.db.courseGrade(c.id);
            const next = App.db
              .assignmentsFor(c.id)
              .filter((a) => U.isActionable(a) && U.statusOf(a) !== 'missing')
              .sort((a, b) => App.db.dueDate(a) - App.db.dueDate(b))[0];
            return (
              '<a class="course-card" href="#/course/' + c.id + '" style="--c:' + App.db.courseColor(c.id) + '">' +
              '<span class="course-card-top"><span class="course-period">' + c.day + ' day · P' + App.db.period(c) + '</span>' +
              '<span class="course-grade" title="Current grade">' + (grade.percent == null ? '—' : Math.round(grade.percent) + '%') + ' <small>' + grade.letter + '</small></span></span>' +
              '<span class="course-name">' + esc(c.name) + '</span>' +
              '<span class="muted small">' + esc(c.teacher) + '</span>' +
              '<span class="course-next">' + (next ? '<span class="muted">Next:</span> ' + esc(next.title) : '<span class="muted">Nothing due</span>') + '</span>' +
              '</a>'
            );
          })
          .join('') +
        '<button class="course-card course-card-add" data-add-daily>' + icon('plus', 20) + '<span>Add an every-day class</span><span class="muted small">Like Period 0 jazz band</span></button>' +
        '</div>' +
        gpaHTML();
    },
  });

  App.addDashboardWidget({
    id: 'feedback',
    title: 'New feedback',
    order: 30,
    refreshOn: ['feedback:seen'],
    render(el) {
      const seen = App.store.get('seenFeedback');
      const graded = App.data.assignments
        .filter((a) => U.statusOf(a) === 'graded' && a.given.feedback)
        .sort((a, b) => App.db.when(b.given.gradedAt) - App.db.when(a.given.gradedAt))
        .slice(0, 5);
      if (!graded.length) {
        el.innerHTML = '<div class="empty-small">No graded work yet.</div>';
        return;
      }
      el.innerHTML =
        '<ul class="feed-list">' +
        graded
          .map((a) => {
            const pct = Math.round((a.given.score / a.points) * 100);
            const isNew = !seen.includes(a.id);
            return (
              '<li><a class="feed-item" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '">' +
              '<span class="dot"></span><span class="feed-text"><span class="feed-title">' + esc(a.title) + (isNew ? ' <span class="badge st-draft">New</span>' : '') + '</span>' +
              '<span class="muted small">' + esc(App.db.course(a.course).short) + ' · graded ' + esc(U.relative(App.db.when(a.given.gradedAt))) + '</span></span>' +
              '<span class="feed-score"><strong>' + a.given.score + '/' + a.points + '</strong><small class="muted">' + pct + '%</small></span></a></li>'
            );
          })
          .join('') +
        '</ul>';
    },
  });

  App.addDashboardWidget({
    id: 'announcements',
    title: 'Announcements',
    order: 40,
    render(el) {
      const list = App.data.announcements.slice().sort((a, b) => App.db.when(b.posted) - App.db.when(a.posted)).slice(0, 4);
      el.innerHTML =
        '<ul class="feed-list">' +
        list
          .map(
            (n) =>
              '<li><a class="feed-item" href="#/course/' + n.course + '" style="--c:' + App.db.courseColor(n.course) + '"><span class="dot"></span><span class="feed-text"><span class="feed-title">' + esc(n.title) + '</span><span class="muted small">' + esc(App.db.course(n.course).short) + ' · ' + esc(U.relative(App.db.when(n.posted))) + '</span></span></a></li>'
          )
          .join('') +
        '</ul>';
    },
  });

  /* ---------- Widget layout ---------- */
  function orderedWidgets() {
    const layout = App.store.get('settings').dashboard;
    const all = App.registry.widgets.slice().sort((a, b) => a.order - b.order);
    if (!layout.order.length) return all;
    return all.slice().sort((a, b) => {
      const ia = layout.order.indexOf(a.id);
      const ib = layout.order.indexOf(b.id);
      return (ia === -1 ? 999 + a.order : ia) - (ib === -1 ? 999 + b.order : ib);
    });
  }

  function renderWidget(w, section) {
    const body = section.querySelector('.widget-body');
    try {
      w.render(body);
    } catch (err) {
      console.error('[dashboard] widget "' + w.id + '" failed:', err);
      body.innerHTML = '<div class="empty-small">This widget had an error. Check the console.</div>';
    }
  }

  function widgetsHTML(widgets) {
    const hidden = App.store.get('settings').dashboard.hidden;
    return widgets
      .filter((w) => editing || !hidden.includes(w.id))
      .map((w, i) => {
        const isHidden = hidden.includes(w.id);
        const tools = editing
          ? '<div class="widget-tools">' +
            '<button class="btn-icon btn-small" data-move="-1" data-id="' + w.id + '" aria-label="Move ' + esc(w.title) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="btn-icon btn-small" data-move="1" data-id="' + w.id + '" aria-label="Move ' + esc(w.title) + ' down"' + (i === widgets.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="btn btn-small" data-hide="' + w.id + '">' + (isHidden ? 'Show' : 'Hide') + '</button></div>'
          : w.link
          ? '<a class="small" href="' + w.link.href + '">' + esc(w.link.label) + '</a>'
          : '';
        return (
          '<section class="card widget' + (w.wide ? ' widget-wide' : '') + (isHidden ? ' widget-hidden' : '') + '" data-widget="' + w.id + '">' +
          '<div class="card-header"><h2>' + esc(w.title) + '</h2>' + tools + '</div>' +
          '<div class="widget-body"></div></section>'
        );
      })
      .join('');
  }

  function render(el) {
    const widgets = orderedWidgets();
    el.innerHTML =
      headerHTML() +
      missingHTML() +
      dueNextHTML() +
      '<div class="row dash-widgets-head"><h2 class="section-title">Overview</h2><span class="spacer"></span>' +
      (editing ? '<button class="btn btn-small" data-reset-layout>Reset layout</button>' : '') +
      '<button class="btn btn-small' + (editing ? ' btn-primary' : '') + '" data-customize>' + (editing ? 'Done' : 'Customize') + '</button></div>' +
      '<div class="widget-grid">' + widgetsHTML(widgets) + '</div>';

    widgets.forEach((w) => {
      const section = el.querySelector('[data-widget="' + w.id + '"]');
      if (section) renderWidget(w, section);
    });

    el.querySelector('[data-customize]').addEventListener('click', () => {
      editing = !editing;
      render(el);
    });
    const reset = el.querySelector('[data-reset-layout]');
    if (reset)
      reset.addEventListener('click', () => {
        App.store.update('settings', (s) => {
          s.dashboard = { order: [], hidden: [] };
        });
        render(el);
      });
    el.querySelectorAll('[data-move]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const ids = orderedWidgets().map((w) => w.id);
        const i = ids.indexOf(btn.dataset.id);
        const j = i + Number(btn.dataset.move);
        if (j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        App.store.update('settings', (s) => {
          s.dashboard.order = ids;
        });
        render(el);
      })
    );
    el.querySelectorAll('[data-hide]').forEach((btn) =>
      btn.addEventListener('click', () => {
        App.store.update('settings', (s) => {
          const h = s.dashboard.hidden;
          const id = btn.dataset.hide;
          s.dashboard.hidden = h.includes(id) ? h.filter((x) => x !== id) : h.concat(id);
        });
        render(el);
      })
    );
  }

  App.router.register('/dashboard', { title: 'Dashboard', nav: 'dashboard', render });

  /* Redraw only the widgets that asked for it when something changes */
  function refreshWidgets(eventName) {
    const cur = App.router.current();
    if (!cur || cur.route.nav !== 'dashboard') return;
    App.registry.widgets
      .filter((w) => (w.refreshOn || []).includes(eventName))
      .forEach((w) => {
        const section = document.querySelector('[data-widget="' + w.id + '"]');
        if (section) renderWidget(w, section);
      });
  }
  ['todos', 'submission', 'feedback:seen', 'planner'].forEach((ev) => App.on(ev, () => refreshWidgets(ev)));
  App.on('profile', () => {
    const cur = App.router.current();
    if (cur && cur.route.nav === 'dashboard') App.router.refresh();
  });
  App.on('theme', () => {
    const cur = App.router.current();
    if (cur && cur.route.nav === 'dashboard') App.router.refresh();
  });

  App.dashboard = { refresh: () => App.router.refresh() };
})();
