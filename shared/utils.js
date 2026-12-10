/* =====================================================================
   shared/utils.js  ·  OWNER: shared (tell the group before changing)

   Small helpers everyone uses: dates, text, statuses and icons.
   Use them as App.utils.fmtDue(date), App.utils.statusOf(assignment) ...
   ===================================================================== */
(function () {
  'use strict';

  const DAY = 24 * 60 * 60 * 1000;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- Assignment statuses ----------
     Every page uses these same labels and colors (PRD ASG-4). */
  const STATUS = {
    open:      { label: 'Not started',               cls: 'st-open' },
    draft:     { label: 'Draft saved',               cls: 'st-draft' },
    submitted: { label: 'Submitted · awaiting grade', cls: 'st-submitted' },
    late:      { label: 'Submitted late',            cls: 'st-late' },
    missing:   { label: 'Missing',                   cls: 'st-missing' },
    graded:    { label: 'Graded',                    cls: 'st-graded' },
    locked:    { label: 'Locked',                    cls: 'st-locked' },
    excused:   { label: 'Excused',                   cls: 'st-excused' },
  };

  const utils = {
    MONTHS, MONTHS_LONG, DAYS, DAYS_LONG, STATUS,

    /* ---------- Text ---------- */
    /* Always escape text before putting it inside innerHTML. */
    esc(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    stripHtml(html) {
      return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    },
    plural(n, word, pluralWord) {
      return n + ' ' + (n === 1 ? word : pluralWord || word + 's');
    },
    uid(prefix = 'id') {
      return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    },
    debounce(fn, ms = 200) {
      let t;
      return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), ms);
      };
    },

    /* ---------- Dates ---------- */
    now() {
      return new Date();
    },
    startOfDay(date = new Date()) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return d;
    },
    addDays(date, n) {
      const d = new Date(date);
      d.setDate(d.getDate() + n);
      return d;
    },
    sameDay(a, b) {
      return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    },
    /* whole calendar days from a to b (tomorrow = 1) */
    dayDiff(a, b) {
      return Math.round((utils.startOfDay(b) - utils.startOfDay(a)) / DAY);
    },
    isoDate(date) {
      const d = new Date(date);
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return d.getFullYear() + '-' + m + '-' + day;
    },
    parseIso(iso) {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d);
    },
    fmtTime(date) {
      let h = date.getHours();
      const m = String(date.getMinutes()).padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return h + ':' + m + ' ' + ampm;
    },
    /* '07:50' -> '7:50 AM' */
    fmtClock(hhmm) {
      const [h, m] = hhmm.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return utils.fmtTime(d);
    },
    fmtDate(date, long = false) {
      return (long ? DAYS_LONG : DAYS)[date.getDay()] + ', ' + (long ? MONTHS_LONG : MONTHS)[date.getMonth()] + ' ' + date.getDate();
    },
    /* 'Today', 'Tomorrow', 'Yesterday', 'Wed, Dec 9' */
    fmtDay(date) {
      const diff = utils.dayDiff(new Date(), date);
      if (diff === 0) return 'Today';
      if (diff === 1) return 'Tomorrow';
      if (diff === -1) return 'Yesterday';
      return utils.fmtDate(date);
    },
    /* Same as fmtDay but lowercase inside a sentence: 'opens tomorrow' */
    fmtDayInline(date) {
      const d = utils.fmtDay(date);
      return /^(Today|Tomorrow|Yesterday)$/.test(d) ? d.toLowerCase() : d;
    },
    /* 'Due today at 11:59 PM' */
    fmtDue(date) {
      return 'Due ' + utils.fmtDay(date).replace(/^(Today|Tomorrow|Yesterday)$/, (w) => w.toLowerCase()) + ' at ' + utils.fmtTime(date);
    },
    /* 'in 1 day, 8 hours', 'in 5 hours', 'in 42 minutes', '2 days ago'
       Coming up: days and hours from 1 day up, whole hours under a day,
       minutes under an hour. Past times stay short ('3 days ago'). */
    relative(date) {
      const ms = date - new Date();
      const abs = Math.abs(ms);
      const mins = Math.floor(abs / 60000);
      if (mins < 1) return 'just now';
      if (ms >= 0) return 'in ' + utils.fmtSpan(abs);
      const hours = Math.floor(abs / 3600000);
      const days = Math.floor(abs / DAY);
      let text;
      if (mins < 60) text = utils.plural(mins, 'minute');
      else if (hours < 24) text = utils.plural(hours, 'hour');
      else text = utils.plural(days, 'day');
      return text + ' ago';
    },
    /* 'Due in 1 day, 8 hours' (or 'Was due 2 days ago') */
    fmtDueIn(date) {
      const ms = date - new Date();
      return ms > 0 ? 'Due in ' + utils.fmtSpan(ms) : 'Was due ' + utils.relative(date);
    },
    /* A length of time in ms -> '1 day, 8 hours' / '5 hours' / '42 minutes' */
    fmtSpan(ms) {
      const mins = Math.floor(ms / 60000);
      if (mins < 60) return utils.plural(Math.max(mins, 1), 'minute');
      const hours = Math.floor(ms / 3600000);
      if (hours < 24) return utils.plural(hours, 'hour');
      const days = Math.floor(hours / 24);
      const rest = hours % 24;
      return utils.plural(days, 'day') + (rest ? ', ' + utils.plural(rest, 'hour') : '');
    },
    /* minutes -> '1 h 30 min' */
    fmtMinutes(min) {
      if (min < 60) return min + ' min';
      const h = Math.floor(min / 60);
      const m = min % 60;
      return h + ' h' + (m ? ' ' + m + ' min' : '');
    },

    /* ---------- Grades ---------- */
    letter(pct) {
      if (pct == null) return '—';
      if (pct >= 93) return 'A';
      if (pct >= 90) return 'A-';
      if (pct >= 87) return 'B+';
      if (pct >= 83) return 'B';
      if (pct >= 80) return 'B-';
      if (pct >= 77) return 'C+';
      if (pct >= 73) return 'C';
      if (pct >= 70) return 'C-';
      if (pct >= 67) return 'D+';
      if (pct >= 60) return 'D';
      return 'F';
    },

    /* ---------- Status ----------
       Works out an assignment's status from the dummy data plus whatever
       the student has done in the site (saved in App.store).
       Returns one of the STATUS keys above. */
    statusOf(a) {
      const now = new Date();
      const mine = App.store.get('submissions')[a.id];
      const given = a.given || {};
      if (given.state === 'excused') return 'excused';
      const unlock = App.db.unlockDate(a);
      if (unlock && now < unlock) return 'locked';
      if (mine) return mine.late ? 'late' : 'submitted';
      if (given.state === 'graded') return 'graded';
      if (given.state === 'submitted') return given.late ? 'late' : 'submitted';
      if (now > App.db.dueDate(a)) return 'missing';
      const draft = App.store.get('drafts')[a.id];
      if (draft && ((draft.text && draft.text.trim()) || (draft.files && draft.files.length) || draft.url)) return 'draft';
      const log = (App.store.get('practiceLogs') || {})[a.id];
      if (log && log.some((e) => e.minutes > 0)) return 'draft';
      return 'open';
    },
    /* Still needs work and can be worked on right now. */
    isActionable(a) {
      const st = utils.statusOf(a);
      return st === 'open' || st === 'draft' || st === 'missing';
    },
    statusBadge(a, status) {
      const st = STATUS[status || utils.statusOf(a)];
      return '<span class="badge ' + st.cls + '">' + st.label + '</span>';
    },

    /* ---------- Icons ----------
       App.utils.icon('calendar') returns an inline SVG string. */
    icon(name, size = 20) {
      const p = ICONS[name] || ICONS.dot;
      return '<svg class="icon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    },
  };

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    checkSquare: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6 6 2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
    file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    chevronLeft: '<path d="m15 6-6 6 6 6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a1.5 1.5 0 0 0 1.5 1.4h7a1.5 1.5 0 0 0 1.5-1.4L18 7M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>',
    message: '<path d="M4 5h16v11H8l-4 4z"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.9-.7-1.3-.7-2.2 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
  };

  App.utils = utils;
})();
