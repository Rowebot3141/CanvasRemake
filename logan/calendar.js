/* =====================================================================
   logan/calendar.js  ·  OWNER: Logan

   The calendar (PRD CAL-1 to CAL-5):
   - Month, Week and Agenda views (Agenda is the default on phones)
   - Every school day labeled A or B; weekends and breaks marked
   - Click a day to see its bell schedule, due work and to-dos
   - Course filters
   - Export to .ics for Google, Outlook or Apple Calendar
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const view = { cursor: U.startOfDay(new Date()), selected: U.startOfDay(new Date()), mode: null };

  function settings() {
    return App.store.get('settings');
  }
  function currentMode() {
    if (view.mode) return view.mode;
    const saved = settings().calendarView;
    if (saved) return saved;
    return window.innerWidth < 768 ? 'agenda' : 'month';
  }

  /* All items, grouped by day: { 'YYYY-MM-DD': { asg: [], todos: [] } } */
  function itemsByDay() {
    const hidden = settings().calendarHidden;
    const map = {};
    const slot = (k) => (map[k] = map[k] || { asg: [], todos: [] });
    App.data.assignments.forEach((a) => {
      if (hidden.includes(a.course)) return;
      const st = U.statusOf(a);
      if (st === 'excused') return;
      slot(U.isoDate(App.db.dueDate(a))).asg.push({ a, st });
    });
    if (App.todos) {
      App.todos.getAll().forEach((t) => {
        if (!t.date || (t.course && hidden.includes(t.course))) return;
        slot(t.date).todos.push(t);
      });
    }
    Object.values(map).forEach((d) => d.asg.sort((x, y) => App.db.dueDate(x.a) - App.db.dueDate(y.a)));
    return map;
  }

  function abBadge(date) {
    const t = App.db.dayType(date);
    if (t.type) return '<span class="ab ab-' + t.type + '" title="' + t.label + '">' + t.type + '</span>';
    return '';
  }

  /* ---------- Month ---------- */
  function monthHTML(items) {
    const first = new Date(view.cursor.getFullYear(), view.cursor.getMonth(), 1);
    const start = U.addDays(first, -first.getDay());
    const today = new Date();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = U.addDays(start, i);
      const key = U.isoDate(d);
      const day = items[key] || { asg: [], todos: [] };
      const type = App.db.dayType(d);
      const all = day.asg.map(({ a, st }) => ({ title: a.title, color: App.db.courseColor(a.course), cls: st })).concat(day.todos.map((t) => ({ title: t.title, color: t.course ? App.db.courseColor(t.course) : 'var(--text-faint)', cls: 'todo' + (t.done ? ' done' : '') })));
      const shown = all.slice(0, 3);
      const cls = ['cal-cell'];
      if (d.getMonth() !== view.cursor.getMonth()) cls.push('other-month');
      if (U.sameDay(d, today)) cls.push('today');
      if (U.sameDay(d, view.selected)) cls.push('selected');
      if (!type.type) cls.push('no-school');
      cells +=
        '<button class="' + cls.join(' ') + '" data-date="' + key + '" aria-label="' + esc(U.fmtDate(d, true) + ', ' + type.label + ', ' + U.plural(all.length, 'item')) + '">' +
        '<span class="cal-cell-top"><span class="cal-num">' + d.getDate() + '</span>' + abBadge(d) + '</span>' +
        (!type.type && type.label !== 'Weekend' && d.getMonth() === view.cursor.getMonth() ? '<span class="cal-holiday">' + esc(type.label) + '</span>' : '') +
        '<span class="cal-items">' +
        shown.map((it) => '<span class="cal-chip st-' + it.cls + '" style="--c:' + it.color + '">' + esc(it.title) + '</span>').join('') +
        (all.length > 3 ? '<span class="cal-more">+' + (all.length - 3) + ' more</span>' : '') +
        '</span></button>';
    }
    return (
      '<div class="cal-month"><div class="cal-weekdays">' + U.DAYS.map((d) => '<span>' + d + '</span>').join('') + '</div>' +
      '<div class="cal-grid">' + cells + '</div></div>'
    );
  }

  /* ---------- Week ---------- */
  function weekHTML(items) {
    const start = U.addDays(view.cursor, -view.cursor.getDay());
    const today = new Date();
    let cols = '';
    for (let i = 0; i < 7; i++) {
      const d = U.addDays(start, i);
      const key = U.isoDate(d);
      const day = items[key] || { asg: [], todos: [] };
      const type = App.db.dayType(d);
      cols +=
        '<div class="week-col' + (U.sameDay(d, today) ? ' today' : '') + (U.sameDay(d, view.selected) ? ' selected' : '') + (!type.type ? ' no-school' : '') + '">' +
        '<button class="week-head" data-date="' + key + '"><span>' + U.DAYS[d.getDay()] + '</span><strong>' + d.getDate() + '</strong>' + (abBadge(d) || '<span class="ab ab-off">–</span>') + '</button>' +
        '<div class="week-items">' +
        day.asg.map(({ a, st }) => '<a class="week-item st-' + st + '" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '"><span class="week-time">' + U.fmtTime(App.db.dueDate(a)) + '</span><span class="week-title">' + esc(a.title) + '</span></a>').join('') +
        day.todos.map((t) => '<a class="week-item todo' + (t.done ? ' done' : '') + '" href="#/todos" style="--c:' + (t.course ? App.db.courseColor(t.course) : 'var(--text-faint)') + '"><span class="week-time">To-do</span><span class="week-title">' + esc(t.title) + '</span></a>').join('') +
        (!day.asg.length && !day.todos.length ? '<span class="week-empty">' + (type.type ? '' : esc(type.label)) + '</span>' : '') +
        '</div></div>';
    }
    return '<div class="cal-week">' + cols + '</div>';
  }

  /* ---------- Agenda ---------- */
  function agendaHTML(items) {
    const start = U.startOfDay(view.cursor);
    let html = '';
    for (let i = 0; i < 21; i++) {
      const d = U.addDays(start, i);
      const key = U.isoDate(d);
      const day = items[key];
      const type = App.db.dayType(d);
      if (!day && !U.sameDay(d, new Date())) continue;
      html +=
        '<section class="agenda-day' + (U.sameDay(d, new Date()) ? ' today' : '') + '"><button class="agenda-date" data-date="' + key + '"><strong>' + esc(U.fmtDay(d)) + '</strong>' +
        (U.fmtDay(d) !== U.fmtDate(d) ? '<span class="muted small">' + esc(U.fmtDate(d)) + '</span>' : '') + abBadge(d) +
        (!type.type && type.label !== 'Weekend' ? '<span class="muted small">' + esc(type.label) + '</span>' : '') + '</button>' +
        '<div class="agenda-items">' +
        (day ? dayItemsHTML(day) : '<p class="muted small">Nothing due.</p>') +
        '</div></section>';
    }
    return '<div class="cal-agenda">' + (html || '<div class="empty-small">Nothing in the next three weeks.</div>') + '</div>';
  }

  function dayItemsHTML(day) {
    return (
      day.asg
        .map(
          ({ a, st }) =>
            '<a class="agenda-item" href="#/assignment/' + a.id + '" style="--c:' + App.db.courseColor(a.course) + '"><span class="agenda-time">' + U.fmtTime(App.db.dueDate(a)) + '</span><span class="agenda-text"><span class="agenda-title">' + esc(a.title) + '</span><span class="muted small"><span class="dot"></span> ' + esc(App.db.course(a.course).short) + (a.submit.length ? '' : ' · in class') + '</span></span>' + U.statusBadge(a, st) + '</a>'
        )
        .join('') +
      day.todos
        .map(
          (t) =>
            '<label class="agenda-item agenda-todo' + (t.done ? ' done' : '') + '" style="--c:' + (t.course ? App.db.courseColor(t.course) : 'var(--text-faint)') + '"><span class="agenda-time">To-do</span><span class="agenda-text"><span class="agenda-title">' + esc(t.title) + '</span><span class="muted small">' + (t.course ? '<span class="dot"></span> ' + esc(App.db.course(t.course).short) : 'Personal') + '</span></span><input type="checkbox" data-todo-toggle="' + t.id + '"' + (t.done ? ' checked' : '') + ' aria-label="Done"></label>'
        )
        .join('')
    );
  }

  /* ---------- Day details ---------- */
  function dayPanelHTML(items) {
    const d = view.selected;
    const key = U.isoDate(d);
    const type = App.db.dayType(d);
    const day = items[key] || { asg: [], todos: [] };
    const schedule = App.db.scheduleFor(d);
    return (
      '<aside class="card day-panel" aria-label="Day details">' +
      '<div class="day-panel-head"><div><h2>' + esc(U.fmtDate(d, true)) + '</h2><p class="muted small">' + esc(type.label) + '</p></div>' + (type.type ? '<span class="ab ab-' + type.type + ' ab-big">' + type.type + '</span>' : '') + '</div>' +
      (schedule.length
        ? '<h3 class="label">Bell schedule</h3><ul class="bell-list">' +
          schedule
            .map((s) =>
              '<li class="' + (s.course ? '' : 'bell-lunch') + '" style="--c:' + (s.course ? App.db.courseColor(s.course.id) : 'transparent') + '"><span class="bell-time">' + U.fmtClock(s.start) + '</span>' +
              (s.course ? '<a href="#/course/' + s.course.id + '"><span class="dot"></span>' + esc(s.course.name) + '</a><span class="muted small">' + esc(s.label.replace('Period ', 'P')) + ' · ' + esc(s.course.room) + '</span>' : '<span class="muted">Lunch</span>') +
              '</li>'
            )
            .join('') +
          '</ul>'
        : '<p class="muted">No classes.</p>') +
      '<h3 class="label">Due and to-dos</h3>' +
      (day.asg.length || day.todos.length ? '<div class="day-items">' + dayItemsHTML(day) + '</div>' : '<p class="muted small">Nothing due this day.</p>') +
      '<form class="todo-quick" data-day-add><input class="input" name="task" placeholder="Add a to-do for this day" aria-label="Add a to-do for this day"><button class="btn" type="submit" aria-label="Add">' + icon('plus', 18) + '</button></form>' +
      '</aside>'
    );
  }

  /* ---------- .ics export (CAL-5) ---------- */
  function exportIcs() {
    const pad = (n) => String(n).padStart(2, '0');
    const local = (d) => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
    const clean = (s) => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Canvas Remake//Prototype//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Canvas Remake assignments'];
    App.data.assignments.forEach((a) => {
      if (U.statusOf(a) === 'excused') return;
      const due = App.db.dueDate(a);
      const c = App.db.course(a.course);
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + a.id + '@canvas-remake.demo',
        'DTSTAMP:' + stamp,
        'DTSTART:' + local(new Date(due.getTime() - 30 * 60000)),
        'DTEND:' + local(due),
        'SUMMARY:' + clean('[' + c.short + '] ' + a.title),
        'DESCRIPTION:' + clean(U.fmtDue(due) + '. ' + a.points + ' points. ' + U.stripHtml(a.description)),
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    const ics = lines.join('\r\n');

    // Embedded previews (like a shared claude.ai link) block downloads, so offer Copy instead
    let embedded = false;
    try {
      embedded = window.self !== window.top;
    } catch (e) {
      embedded = true;
    }
    if (embedded) {
      showIcsDialog(ics);
      return;
    }
    const blob = new Blob([ics], { type: 'text/calendar' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'canvas-remake-assignments.ics';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 1000);
    App.toast('Open the file to add your due dates to Google, Outlook or Apple Calendar.', { title: 'Calendar file downloaded', type: 'success' });
  }

  function showIcsDialog(ics) {
    const wrap = document.createElement('div');
    wrap.className = 'ics-overlay';
    wrap.innerHTML =
      '<div class="ics-dialog card" role="dialog" aria-modal="true" aria-labelledby="ics-title">' +
      '<h2 id="ics-title">Export to your calendar</h2>' +
      '<p class="muted">Downloads are blocked in this preview. Copy the text below, paste it into a new file named <strong>assignments.ics</strong>, then open that file. When the site runs from VS Code or Live Server, this button downloads the file directly.</p>' +
      '<textarea class="textarea ics-text" readonly aria-label="Calendar file text"></textarea>' +
      '<div class="row"><span class="spacer"></span><button class="btn" data-ics-close>Close</button><button class="btn btn-primary" data-ics-copy>Copy</button></div></div>';
    wrap.querySelector('.ics-text').value = ics;
    document.getElementById('overlay-root').appendChild(wrap);
    const close = () => wrap.remove();
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close();
    });
    wrap.querySelector('[data-ics-close]').addEventListener('click', close);
    wrap.querySelector('[data-ics-copy]').addEventListener('click', () => {
      const area = wrap.querySelector('.ics-text');
      const done = () => App.toast('Calendar text copied.', { type: 'success' });
      const fallback = () => {
        area.select();
        try {
          document.execCommand('copy');
          done();
        } catch (e) {
          App.toast('Select the text and copy it with Ctrl+C.', { type: 'warning' });
        }
      };
      try {
        navigator.clipboard.writeText(ics).then(done, fallback);
      } catch (e) {
        fallback();
      }
    });
    wrap.querySelector('[data-ics-copy]').focus();
  }

  /* ---------- Page ---------- */
  function title(mode) {
    if (mode === 'month') return U.MONTHS_LONG[view.cursor.getMonth()] + ' ' + view.cursor.getFullYear();
    if (mode === 'week') {
      const s = U.addDays(view.cursor, -view.cursor.getDay());
      const e = U.addDays(s, 6);
      return U.MONTHS[s.getMonth()] + ' ' + s.getDate() + ' – ' + (s.getMonth() !== e.getMonth() ? U.MONTHS[e.getMonth()] + ' ' : '') + e.getDate();
    }
    return 'Next 3 weeks';
  }

  function move(mode, dir) {
    if (mode === 'month') view.cursor = new Date(view.cursor.getFullYear(), view.cursor.getMonth() + dir, 1);
    else view.cursor = U.addDays(view.cursor, dir * (mode === 'week' ? 7 : 21));
  }

  function render(el) {
    const mode = currentMode();
    const items = itemsByDay();
    const hidden = settings().calendarHidden;
    const body = mode === 'month' ? monthHTML(items) : mode === 'week' ? weekHTML(items) : agendaHTML(items);

    el.innerHTML =
      '<div class="page-header cal-header"><div><h1>' + esc(title(mode)) + '</h1><p class="muted">' + icon('calendar', 14) + ' A and B days are marked on every school day.</p></div>' +
      '<div class="cal-controls">' +
      '<div class="row"><button class="btn-icon" data-move="-1" aria-label="Previous">' + icon('chevronLeft') + '</button><button class="btn btn-small" data-today>Today</button><button class="btn-icon" data-move="1" aria-label="Next">' + icon('chevronRight') + '</button></div>' +
      '<div class="segmented" role="group" aria-label="Calendar view">' + ['month', 'week', 'agenda'].map((m) => '<button data-mode="' + m + '" aria-pressed="' + (m === mode) + '">' + m[0].toUpperCase() + m.slice(1) + '</button>').join('') + '</div>' +
      '<details class="filter-menu"><summary class="btn btn-small">Classes' + (hidden.length ? ' (' + (App.data.courses.length - hidden.length) + ')' : '') + '</summary><div class="filter-pop">' +
      App.data.courses.map((c) => '<label class="filter-opt"><input type="checkbox" data-course-filter="' + c.id + '"' + (hidden.includes(c.id) ? '' : ' checked') + '><span class="dot" style="--c:' + App.db.courseColor(c.id) + '"></span>' + esc(c.name) + '</label>').join('') +
      '</div></details>' +
      '<button class="btn btn-small" data-export>' + icon('download', 16) + 'Export</button>' +
      '</div></div>' +
      '<div class="cal-layout cal-' + mode + '-mode"><div class="cal-main">' + body + '</div>' + dayPanelHTML(items) + '</div>';

    el.querySelectorAll('[data-move]').forEach((b) =>
      b.addEventListener('click', () => {
        move(mode, Number(b.dataset.move));
        render(el);
      })
    );
    el.querySelector('[data-today]').addEventListener('click', () => {
      view.cursor = U.startOfDay(new Date());
      view.selected = U.startOfDay(new Date());
      render(el);
    });
    el.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        view.mode = b.dataset.mode;
        App.store.update('settings', (s) => {
          s.calendarView = view.mode;
        });
        render(el);
      })
    );
    el.querySelectorAll('[data-date]').forEach((b) =>
      b.addEventListener('click', () => {
        view.selected = U.parseIso(b.dataset.date);
        render(el);
        if (window.innerWidth < 768) {
          const panel = el.querySelector('.day-panel');
          if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      })
    );
    el.querySelectorAll('[data-course-filter]').forEach((box) =>
      box.addEventListener('change', () => {
        App.store.update('settings', (s) => {
          const id = box.dataset.courseFilter;
          s.calendarHidden = box.checked ? s.calendarHidden.filter((x) => x !== id) : s.calendarHidden.concat(id);
        });
        render(el);
        const menu = el.querySelector('.filter-menu');
        if (menu) menu.open = true;
      })
    );
    el.querySelectorAll('[data-todo-toggle]').forEach((box) =>
      box.addEventListener('change', () => {
        App.todos.toggle(box.dataset.todoToggle);
        render(el);
      })
    );
    el.querySelector('[data-export]').addEventListener('click', exportIcs);
    el.querySelector('[data-day-add]').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = e.target.task;
      if (App.todos.add({ title: input.value, date: U.isoDate(view.selected) })) {
        render(el);
        App.toast('Added to ' + U.fmtDayInline(view.selected) + '.', { type: 'success', duration: 2500 });
      }
    });
  }

  App.router.register('/calendar', { title: 'Calendar', nav: 'calendar', render });

  App.calendar = { exportIcs };
})();
