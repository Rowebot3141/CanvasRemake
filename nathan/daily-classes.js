/* =====================================================================
   nathan/daily-classes.js  ·  OWNER: Nathan

   Every-day classes the student adds themselves, like jazz band before
   school. They meet on both A and B days, so they show as
   "Period 0 · A/B day" everywhere a course shows up:
   - sidebar, dashboard course cards, course page, search
   - the bell schedule (App.db.scheduleFor), so the calendar shows them
   - Rowe's planner, which shows them as fixed blocks

   They are saved in App.store 'dailyClasses' and added to
   App.data.courses as normal courses with  day: 'A/B'.

   Public:  App.dailyClasses.open()       opens the add/remove dialog
            App.dailyClasses.list()       the student's every-day classes
            App.dailyClasses.label(c)     'Period 0 · A/B day'
   Fires:   App.emit('courses') when one is added or removed
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const COLORS = ['#e8590c', '#3b5bdb', '#9c36b5', '#2b8a3e', '#c92a2a', '#0b7285'];

  function saved() {
    return App.store.get('dailyClasses') || [];
  }

  function toCourse(d) {
    return {
      id: d.id,
      name: d.name,
      short: d.name.length > 12 ? d.name.split(' ')[0] : d.name,
      teacher: d.teacher || 'No teacher listed',
      room: d.room || '—',
      day: 'A/B',
      slot: d.period,
      start: d.start,
      end: d.end,
      color: d.color,
      daily: true,
      categories: [],
      modules: [],
      syllabus: '<p class="muted">Nothing to see here yet. You added this class yourself, so it has no teacher pages.</p>',
      resources: [],
    };
  }

  /* Keep App.data.courses in step with what the student saved */
  function sync() {
    const courses = App.data.courses;
    for (let i = courses.length - 1; i >= 0; i--) if (courses[i].daily) courses.splice(i, 1);
    saved().forEach((d) => courses.push(toCourse(d)));
  }

  function changed() {
    sync();
    if (App.nav && App.nav.refresh) App.nav.refresh();
    App.emit('courses');
    App.router.refresh();
  }

  function add(d) {
    const list = saved().slice();
    list.push(Object.assign({ id: 'daily-' + Date.now().toString(36), color: COLORS[list.length % COLORS.length] }, d));
    App.store.set('dailyClasses', list);
    changed();
  }

  function remove(id) {
    App.store.set('dailyClasses', saved().filter((d) => d.id !== id));
    changed();
  }

  function label(c) {
    return 'Period ' + c.slot + ' · A/B day';
  }

  /* ---------- Add / remove dialog ---------- */
  function listHTML() {
    const list = saved();
    if (!list.length) return '<p class="muted small">You haven’t added any every-day classes yet.</p>';
    return (
      '<ul class="daily-list">' +
      list
        .map(
          (d) =>
            '<li style="--c:' + esc(d.color) + '"><span class="dot"></span><span class="daily-list-text"><strong>' + esc(d.name) + '</strong><span class="muted small">Period ' + d.period + ' A/B day · ' + esc(U.fmtClock(d.start)) + '–' + esc(U.fmtClock(d.end)) + '</span></span>' +
            '<button class="btn btn-small btn-ghost" data-daily-remove="' + esc(d.id) + '" aria-label="Remove ' + esc(d.name) + '">' + icon('trash', 16) + 'Remove</button></li>'
        )
        .join('') +
      '</ul>'
    );
  }

  function open() {
    const wrap = document.createElement('div');
    wrap.className = 'daily-overlay';
    wrap.innerHTML =
      '<div class="daily-dialog card" role="dialog" aria-modal="true" aria-labelledby="daily-title">' +
      '<div class="row"><h2 id="daily-title">Every-day classes</h2><span class="spacer"></span><button class="btn-icon" data-daily-close aria-label="Close">' + icon('x') + '</button></div>' +
      '<p class="muted">For a class you have on both A and B days, like jazz band before school. It shows in your courses, calendar and planner every school day.</p>' +
      '<div data-daily-list>' + listHTML() + '</div>' +
      '<form class="daily-form" data-daily-form>' +
      '<label class="field daily-name"><span>Class name</span><input class="input" name="name" required maxlength="40" placeholder="Jazz Band"></label>' +
      '<label class="field"><span>Period</span><input class="input" name="period" type="number" min="0" max="9" value="0" required></label>' +
      '<label class="field"><span>Starts</span><input class="input" name="start" type="time" value="06:45" required></label>' +
      '<label class="field"><span>Ends</span><input class="input" name="end" type="time" value="07:45" required></label>' +
      '<label class="field"><span>Teacher <span class="muted">(optional)</span></span><input class="input" name="teacher" maxlength="40"></label>' +
      '<label class="field"><span>Room <span class="muted">(optional)</span></span><input class="input" name="room" maxlength="20"></label>' +
      '<div class="daily-actions"><button class="btn btn-primary" type="submit">' + icon('plus', 16) + 'Add class</button></div>' +
      '</form></div>';
    document.getElementById('overlay-root').appendChild(wrap);

    const close = () => {
      wrap.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close();
      const rm = e.target.closest('[data-daily-remove]');
      if (rm) {
        const d = saved().find((x) => x.id === rm.dataset.dailyRemove);
        remove(rm.dataset.dailyRemove);
        wrap.querySelector('[data-daily-list]').innerHTML = listHTML();
        if (d) App.toast(d.name + ' was removed.');
      }
    });
    wrap.querySelector('[data-daily-close]').addEventListener('click', close);
    const form = wrap.querySelector('[data-daily-form]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const start = f.get('start');
      const end = f.get('end');
      if (end <= start) {
        App.toast('The class has to end after it starts.', { type: 'warning' });
        return;
      }
      const name = String(f.get('name')).trim();
      add({ name, period: Number(f.get('period')), start, end, teacher: String(f.get('teacher')).trim(), room: String(f.get('room')).trim() });
      form.reset();
      wrap.querySelector('[data-daily-list]').innerHTML = listHTML();
      App.toast(name + ' now shows every school day.', { type: 'success', title: 'Class added' });
    });
    form.querySelector('[name="name"]').focus();
  }

  /* Buttons anywhere with data-add-daily open the dialog */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add-daily]');
    if (!btn) return;
    e.preventDefault();
    open();
  });

  sync(); // before the sidebar and pages draw
  App.on('store:change', ({ key }) => {
    if (key === '*') changed(); // demo reset
  });

  App.dailyClasses = { open, list: saved, label };
})();
