/* =====================================================================
   shared/store.js  ·  OWNER: shared (tell the group before changing)

   Saves everything the student does in the browser (localStorage), so
   it survives a refresh. The dummy data in data.js is never changed.

     App.store.get('todos')                       -> read a value
     App.store.set('todos', list)                 -> replace a value
     App.store.update('settings', s => { s.theme = 'dark'; })
                                                  -> change part of a value
     App.store.reset()                            -> back to the demo start

   Every change fires App.emit('store:change', { key }).

   Saved keys:
     submissions      { [assignmentId]: { type, text, files, url, submittedAt, late, attempt } }
     drafts           { [assignmentId]: { text, files, url, savedAt } }
     todos            [ { id, title, date, course, minutes, done } ]
     settings         theme, colors, notifications, dashboard layout, showGpa ...
     profile          { name, picture }  (empty name = the demo student's name)
     readNotifications [ notificationId ]
     seenFeedback     [ assignmentId ]
     planner          { minutes, done: { [stepKey]: true }, breaks: { date, list: [ { id, afterKey, minutes } ] } }
     dailyClasses     [ { id, name, period, start, end, teacher, room, color } ]  every-day classes the student added
     testRuns         [ { task, seconds, clicks, finishedAt, completed } ]
     practiceLogs     { [assignmentId]: [ { id, date, minutes, text } ] }
   ===================================================================== */
(function () {
  'use strict';

  const KEY = 'canvasRemake.v1';

  function defaults() {
    const day = (n) => App.utils.isoDate(App.utils.addDays(new Date(), n));
    return {
      submissions: {},
      drafts: {},
      todos: [
        { id: 'todo-1', title: 'Study flashcards for the Calc quiz', date: day(1), course: 'calc', minutes: 20, done: false },
        { id: 'todo-2', title: 'Return library book', date: day(0), course: null, minutes: 10, done: false },
        { id: 'todo-3', title: 'Email Mrs. Lund about the review session', date: day(2), course: 'apush', minutes: 5, done: false },
        { id: 'todo-4', title: 'Charge camera for photo story', date: null, course: 'media', minutes: 5, done: false },
      ],
      settings: {
        theme: 'light',
        followSystem: false,
        accent: '#4f6bed',
        courseColors: {},
        density: 'comfortable',
        largeText: false,
        reducedMotion: false,
        splitPercent: 50,
        showGpa: false,
        calendarView: null,
        calendarHidden: [],
        dashboard: { order: [], hidden: [] },
        notifications: {
          due: true,
          grades: true,
          announcements: true,
          reminders: true,
          leadHours: 24,
          popups: true,
          browser: false,
          quietOn: false,
          quietStart: '22:00',
          quietEnd: '07:00',
        },
      },
      profile: { name: '', picture: null },
      readNotifications: [],
      seenFeedback: [],
      planner: { minutes: 90, includeTodos: true, done: {}, breaks: { date: null, list: [] } },
      dailyClasses: [],
      testRuns: [],
      // Band demo: three blank weekly entries to fill in (rowe/practice-log.js)
      practiceLogs: {
        'band-3': [
          { id: 'log-3', date: '2026-12-13', minutes: null, text: '' },
          { id: 'log-2', date: '2026-12-06', minutes: null, text: '' },
          { id: 'log-1', date: '2026-11-29', minutes: null, text: '' },
        ],
      },
    };
  }

  /* Merge saved data over the defaults, so new settings added later
     still get a default value for students who saved before. */
  function merge(base, saved) {
    if (Array.isArray(base) || typeof base !== 'object' || base === null) {
      return saved === undefined ? base : saved;
    }
    const out = Object.assign({}, base);
    Object.keys(saved || {}).forEach((k) => {
      out[k] = k in base ? merge(base[k], saved[k]) : saved[k];
    });
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? merge(defaults(), JSON.parse(raw)) : defaults();
    } catch (err) {
      console.warn('[store] could not read saved data; starting fresh.', err);
      return defaults();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('[store] could not save (private window or storage full).', err);
    }
  }

  App.store = {
    get(key) {
      return state[key];
    },
    set(key, value) {
      state[key] = value;
      save();
      App.emit('store:change', { key });
    },
    /* fn gets the current value; change it in place or return a new one */
    update(key, fn) {
      const result = fn(state[key]);
      if (result !== undefined) state[key] = result;
      save();
      App.emit('store:change', { key });
    },
    reset() {
      state = defaults();
      save();
      App.emit('store:change', { key: '*' });
    },
  };
})();
