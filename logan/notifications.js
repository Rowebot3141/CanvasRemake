/* =====================================================================
   logan/notifications.js  ·  OWNER: Logan

   Notifications and reminders (PRD NOT-1 to NOT-7):
   - Bell in the top bar with an unread count, and a panel grouped into
     Due soon, Grades, Announcements and Reminders
   - Built from the data; locked work never creates a notification
   - Preferences: categories, reminder timing, quiet hours, pop-ups,
     optional browser notifications (Settings > Notifications)
   - A pop-up reminder of what's due today when the site opens

   Public:  App.notifications.getAll(), unreadCount(), open(), close()
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  const CATS = [
    { id: 'all', label: 'All' },
    { id: 'due', label: 'Due soon' },
    { id: 'grades', label: 'Grades' },
    { id: 'announcements', label: 'Announcements' },
    { id: 'reminders', label: 'Reminders' },
  ];
  const CAT_ICON = { due: 'clock', grades: 'star', announcements: 'message', reminders: 'checkSquare' };

  let panel = null;
  let filter = 'all';

  function prefs() {
    return App.store.get('settings').notifications;
  }

  /* ---------- Build the list from the data ---------- */
  function getAll() {
    const p = prefs();
    const now = new Date();
    const lead = p.leadHours * 3600000;
    const list = [];

    App.data.assignments.forEach((a) => {
      const st = U.statusOf(a);
      if (st === 'locked' || st === 'excused') return; // NOT-2: never for locked work
      const due = App.db.dueDate(a);
      const c = App.db.course(a.course);
      const color = App.db.courseColor(a.course);
      if (p.due && a.submit.length && (st === 'open' || st === 'draft') && due > now && due - now <= lead) {
        list.push({ id: 'due:' + a.id, cat: 'due', title: a.title, body: c.short + ' · ' + U.fmtDue(due), time: new Date(Math.max(due - lead, now - 1)), href: '#/assignment/' + a.id, color, urgent: due - now < 6 * 3600000 });
      }
      if (p.due && a.submit.length && st === 'missing' && now - due < 7 * 86400000) {
        list.push({ id: 'missing:' + a.id, cat: 'due', title: 'Missing: ' + a.title, body: c.short + ' · was due ' + U.fmtDayInline(due), time: due, href: '#/assignment/' + a.id, color, urgent: true });
      }
      if (p.grades && st === 'graded' && a.given.gradedAt) {
        const at = App.db.when(a.given.gradedAt);
        if (now - at < 14 * 86400000) {
          list.push({ id: 'grade:' + a.id, cat: 'grades', title: 'Graded: ' + a.title, body: c.short + ' · ' + a.given.score + '/' + a.points + (a.given.feedback ? ' · new feedback' : ''), time: at, href: '#/assignment/' + a.id, color });
        }
      }
    });

    if (p.announcements) {
      App.data.announcements.forEach((n) => {
        const at = App.db.when(n.posted);
        if (now - at < 7 * 86400000) {
          list.push({ id: 'ann:' + n.id, cat: 'announcements', title: n.title, body: App.db.course(n.course).short + ' · ' + n.body, time: at, href: '#/course/' + n.course, color: App.db.courseColor(n.course) });
        }
      });
    }

    if (p.reminders && App.todos) {
      const today = U.startOfDay(now);
      App.todos.getAll().forEach((t) => {
        if (t.done || !t.date) return;
        const d = U.parseIso(t.date);
        if (d > today) return;
        const overdue = d < today;
        list.push({ id: 'todo:' + t.id + ':' + t.date, cat: 'reminders', title: (overdue ? 'Overdue to-do: ' : 'To-do today: ') + t.title, body: U.fmtDay(d), time: new Date(d.getTime() + 7 * 3600000), href: '#/todos', color: t.course ? App.db.courseColor(t.course) : 'var(--text-faint)', urgent: overdue });
      });
    }

    const read = App.store.get('readNotifications');
    list.forEach((n) => (n.unread = !read.includes(n.id)));
    return list.sort((a, b) => b.time - a.time);
  }

  function unreadCount() {
    return getAll().filter((n) => n.unread).length;
  }

  function markRead(ids) {
    App.store.update('readNotifications', (list) => Array.from(new Set(list.concat(ids))));
  }

  /* ---------- Bell ---------- */
  function updateBadge() {
    const btn = document.querySelector('[data-bell]');
    if (!btn) return;
    const n = unreadCount();
    let badge = btn.querySelector('.count-badge');
    if (n && !badge) {
      badge = document.createElement('span');
      badge.className = 'count-badge';
      btn.appendChild(badge);
    }
    if (badge) {
      if (n) badge.textContent = n > 9 ? '9+' : String(n);
      else badge.remove();
    }
    btn.setAttribute('aria-label', 'Notifications' + (n ? ', ' + n + ' unread' : ''));
  }

  App.addTopbarButton({
    id: 'bell',
    order: 20,
    render(el) {
      el.innerHTML = '<button class="btn-icon" data-bell aria-haspopup="dialog">' + icon('bell') + '</button>';
      el.querySelector('[data-bell]').addEventListener('click', (e) => {
        e.stopPropagation();
        panel ? close() : open();
      });
      updateBadge();
    },
  });

  /* ---------- Panel ---------- */
  function panelHTML() {
    const all = getAll();
    const list = filter === 'all' ? all : all.filter((n) => n.cat === filter);
    const unread = all.filter((n) => n.unread).length;
    return (
      '<div class="notif-head"><h2>Notifications</h2><span class="spacer"></span>' +
      (unread ? '<button class="btn btn-small btn-ghost" data-read-all>Mark all read</button>' : '') +
      '<a class="btn-icon btn-small" href="#/settings/notifications" aria-label="Notification settings" data-close-panel>' + icon('gear', 18) + '</a>' +
      '<button class="btn-icon btn-small" data-close-panel aria-label="Close">' + icon('x', 18) + '</button></div>' +
      '<div class="notif-filters">' +
      CATS.map((c) => {
        const count = c.id === 'all' ? unread : all.filter((n) => n.cat === c.id && n.unread).length;
        return '<button class="chip" data-cat="' + c.id + '" aria-pressed="' + (filter === c.id) + '">' + c.label + (count ? ' <span class="chip-count">' + count + '</span>' : '') + '</button>';
      }).join('') +
      '</div>' +
      '<div class="notif-list">' +
      (list.length
        ? list
            .map(
              (n) =>
                '<a class="notif-item' + (n.unread ? ' unread' : '') + (n.urgent ? ' urgent' : '') + '" href="' + n.href + '" data-nid="' + esc(n.id) + '" style="--c:' + n.color + '">' +
                '<span class="notif-icon">' + icon(CAT_ICON[n.cat], 18) + '</span>' +
                '<span class="notif-text"><span class="notif-title">' + esc(n.title) + '</span><span class="notif-body">' + esc(n.body) + '</span><span class="notif-time">' + esc(U.relative(n.time)) + '</span></span>' +
                (n.unread ? '<span class="unread-dot" aria-label="Unread"></span>' : '') +
                '</a>'
            )
            .join('')
        : '<div class="empty-small">You’re all caught up.</div>') +
      '</div>'
    );
  }

  function drawPanel() {
    if (!panel) return;
    panel.innerHTML = panelHTML();
    panel.querySelectorAll('[data-cat]').forEach((b) =>
      b.addEventListener('click', () => {
        filter = b.dataset.cat;
        drawPanel();
      })
    );
    const readAll = panel.querySelector('[data-read-all]');
    if (readAll)
      readAll.addEventListener('click', () => {
        markRead(getAll().map((n) => n.id));
        drawPanel();
        updateBadge();
      });
    panel.querySelectorAll('[data-close-panel]').forEach((b) => b.addEventListener('click', () => setTimeout(close, 0)));
    panel.querySelectorAll('[data-nid]').forEach((a) =>
      a.addEventListener('click', () => {
        markRead([a.dataset.nid]);
        close();
      })
    );
  }

  function open() {
    if (panel) return;
    panel = document.createElement('div');
    panel.className = 'notif-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Notifications');
    document.getElementById('overlay-root').appendChild(panel);
    drawPanel();
    // Focus the panel itself so no button shows a focus ring on open.
    // Tab still moves straight into the panel's buttons.
    panel.tabIndex = -1;
    panel.focus();
    setTimeout(() => document.addEventListener('click', outside), 0);
  }

  function close() {
    if (!panel) return;
    panel.remove();
    panel = null;
    document.removeEventListener('click', outside);
    updateBadge();
  }

  function outside(e) {
    if (panel && !panel.contains(e.target) && !e.target.closest('[data-bell]')) close();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel) {
      close();
      const bell = document.querySelector('[data-bell]');
      if (bell) bell.focus();
    }
  });

  /* ---------- Quiet hours (NOT-5) ---------- */
  function inQuietHours(date = new Date()) {
    const p = prefs();
    if (!p.quietOn) return false;
    const hhmm = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
    return p.quietStart <= p.quietEnd ? hhmm >= p.quietStart && hhmm < p.quietEnd : hhmm >= p.quietStart || hhmm < p.quietEnd;
  }

  /* ---------- Reminder when the site opens (NOT-6, NOT-7) ---------- */
  function dueToday() {
    const now = new Date();
    return App.data.assignments.filter((a) => {
      const st = U.statusOf(a);
      return a.submit.length && (st === 'open' || st === 'draft') && U.sameDay(App.db.dueDate(a), now) && App.db.dueDate(a) > now;
    });
  }

  function startupReminder() {
    const p = prefs();
    try {
      if (sessionStorage.getItem('canvasRemake.reminded')) return;
      sessionStorage.setItem('canvasRemake.reminded', '1');
    } catch (e) {
      /* storage blocked: show it anyway */
    }
    if (!p.popups || inQuietHours()) return;
    const items = dueToday();
    if (!items.length) return;
    const names = items.slice(0, 2).map((a) => a.title).join(' and ') + (items.length > 2 ? ', plus ' + (items.length - 2) + ' more' : '');
    App.toast(names, {
      title: U.plural(items.length, 'assignment') + ' due today',
      type: 'warning',
      duration: 8000,
      action: { label: 'View', onClick: () => App.router.go('/assignment/' + items[0].id) },
    });
    if (p.browser && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(U.plural(items.length, 'assignment') + ' due today', { body: names });
      } catch (e) {
        /* some browsers only allow this from a service worker */
      }
    }
  }

  /* ---------- Settings > Notifications ---------- */
  /* Reminder slider: every hour from 1 hour to 1 day, then 6-hour steps to 2 days */
  const LEAD_STEPS = [];
  for (let h = 1; h <= 24; h++) LEAD_STEPS.push(h);
  for (let h = 30; h <= 48; h += 6) LEAD_STEPS.push(h);
  function leadIndex(hours) {
    let best = 0;
    LEAD_STEPS.forEach((h, i) => {
      if (Math.abs(h - hours) < Math.abs(LEAD_STEPS[best] - hours)) best = i;
    });
    return best;
  }
  function leadLabel(hours) {
    return U.fmtSpan(hours * 3600000) + ' before';
  }

  function renderSettings(el) {
    const p = prefs();
    const toggle = (key, label, help) =>
      '<div class="setting-row"><div><strong>' + label + '</strong>' + (help ? '<p class="muted small">' + help + '</p>' : '') + '</div>' +
      '<label class="toggle"><input type="checkbox" data-pref="' + key + '"' + (p[key] ? ' checked' : '') + '><span></span><span class="sr-only">' + label + '</span></label></div>';
    const browserState = !('Notification' in window) ? 'unsupported' : Notification.permission;

    el.innerHTML =
      toggle('due', 'Due soon and missing work') +
      toggle('grades', 'Grades and feedback') +
      toggle('announcements', 'Announcements') +
      toggle('reminders', 'To-do reminders') +
      '<div class="setting-row lead-row"><div><strong>Remind me before work is due</strong><p class="muted small" data-lead-label>' + esc(leadLabel(p.leadHours)) + '</p></div>' +
      '<input type="range" class="lead-slider" min="0" max="' + (LEAD_STEPS.length - 1) + '" step="1" value="' + leadIndex(p.leadHours) + '" data-lead aria-label="Remind me before work is due" aria-valuetext="' + esc(leadLabel(p.leadHours)) + '"></div>' +
      toggle('popups', 'Pop-up reminder when I open the site', 'Lists what’s due today.') +
      toggle('quietOn', 'Quiet hours', 'No pop-ups during these hours.') +
      '<div class="setting-row quiet-times' + (p.quietOn ? '' : ' is-off') + '"><div><strong>Quiet from</strong></div><div class="row"><input class="input select-auto" type="time" data-quiet="quietStart" value="' + p.quietStart + '" aria-label="Quiet hours start"><span class="muted">to</span><input class="input select-auto" type="time" data-quiet="quietEnd" value="' + p.quietEnd + '" aria-label="Quiet hours end"></div></div>' +
      '<div class="setting-row"><div><strong>Browser notifications</strong><p class="muted small">' +
      (browserState === 'granted' ? 'Allowed in this browser.' : browserState === 'denied' ? 'Blocked. Change it in your browser’s site settings.' : browserState === 'unsupported' ? 'Not supported here.' : 'Get reminders even when this tab is in the background.') +
      '</p></div>' +
      (browserState === 'default' ? '<button class="btn btn-small" data-ask-permission>Allow</button>' : browserState === 'granted' ? '<label class="toggle"><input type="checkbox" data-pref="browser"' + (p.browser ? ' checked' : '') + '><span></span><span class="sr-only">Browser notifications</span></label>' : '') +
      '</div>' +
      '<div class="setting-row"><div><strong>Try it</strong><p class="muted small">Shows today’s reminder now.</p></div><button class="btn btn-small" data-test-reminder>Send a test reminder</button></div>';

    const set = (patch) => {
      App.store.update('settings', (s) => {
        Object.assign(s.notifications, patch);
      });
      updateBadge();
    };
    el.querySelectorAll('[data-pref]').forEach((box) =>
      box.addEventListener('change', () => {
        set({ [box.dataset.pref]: box.checked });
        if (box.dataset.pref === 'quietOn') el.querySelector('.quiet-times').classList.toggle('is-off', !box.checked);
      })
    );
    const lead = el.querySelector('[data-lead]');
    const leadText = el.querySelector('[data-lead-label]');
    lead.addEventListener('input', () => {
      const label = leadLabel(LEAD_STEPS[lead.value]);
      leadText.textContent = label;
      lead.setAttribute('aria-valuetext', label);
    });
    lead.addEventListener('change', () => set({ leadHours: LEAD_STEPS[lead.value] }));
    el.querySelectorAll('[data-quiet]').forEach((input) => input.addEventListener('change', () => set({ [input.dataset.quiet]: input.value })));
    const ask = el.querySelector('[data-ask-permission]');
    if (ask)
      ask.addEventListener('click', () => {
        try {
          Promise.resolve(Notification.requestPermission())
            .then((result) => {
              if (result === 'granted') set({ browser: true });
              renderSettings(el);
            })
            .catch(() => App.toast('This browser blocked the request.', { type: 'warning' }));
        } catch (e) {
          App.toast('This browser blocked the request.', { type: 'warning' });
        }
      });
    el.querySelector('[data-test-reminder]').addEventListener('click', () => {
      const items = dueToday();
      if (inQuietHours()) App.toast('Quiet hours are on right now, so real reminders would wait.', { title: 'Quiet hours' });
      else if (items.length) App.toast(items.map((a) => a.title).join(', '), { title: U.plural(items.length, 'assignment') + ' due today', type: 'warning' });
      else App.toast('Nothing is due later today.', { title: 'All clear', type: 'success' });
    });
  }

  App.addSettingsSection({ id: 'notifications', title: 'Notifications', order: 20, render: renderSettings });

  /* ---------- Keep the bell up to date ---------- */
  const WATCH = ['submissions', 'todos', 'settings', 'readNotifications', 'seenFeedback', '*'];
  App.on('store:change', ({ key }) => {
    if (WATCH.includes(key)) updateBadge();
  });
  App.on('feedback:seen', ({ id }) => markRead(['grade:' + id])); // opening feedback reads its notification
  App.on('route', () => close());
  App.on('ready', () => setTimeout(startupReminder, 900));
  setInterval(updateBadge, 60000); // due-soon items appear as time passes

  App.notifications = { getAll, unreadCount, open, close, markRead };
})();
