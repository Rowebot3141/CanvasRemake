/* =====================================================================
   shared/core.js  ·  OWNER: shared (tell the group before changing)

   Creates the global `App` object that every other file plugs into.
   - App.on / App.emit   : a tiny event system so sections can react
                           to each other without editing each other's files
   - App.onStart         : run code once the page is ready
   - App.addDashboardWidget / addSettingsSection / addTopbarButton
                         : how each section adds itself to shared screens
   - App.toast           : small pop-up messages used by everyone
   ===================================================================== */
(function () {
  'use strict';

  const listeners = {};
  const startHooks = [];

  window.App = {
    version: '0.1.0 (prototype)',

    /* ---------- Events ----------
       App.on('submission', (data) => { ... })
       App.emit('submission', { id: 'calc-4' })
       Events used in the prototype:
         'route'         a page finished drawing      { path, nav }
         'store:change'  saved data changed           { key }
         'submission'    an assignment was submitted  { id }
         'todos'         to-dos changed
         'theme'         the theme or colors changed
         'feedback:seen' feedback was opened          { id }
    */
    on(event, fn) {
      (listeners[event] = listeners[event] || []).push(fn);
      return () => {
        listeners[event] = listeners[event].filter((f) => f !== fn);
      };
    },
    emit(event, payload) {
      (listeners[event] || []).slice().forEach((fn) => {
        try {
          fn(payload);
        } catch (err) {
          console.error('[App] listener for "' + event + '" failed:', err);
        }
      });
    },

    /* ---------- Start-up ----------
       App.onStart(() => { ...runs after every file has loaded... })
       `order` lets shared code run first (lower runs earlier). */
    onStart(fn, order = 50) {
      startHooks.push({ fn, order });
    },
    _runStart() {
      startHooks
        .sort((a, b) => a.order - b.order)
        .forEach(({ fn }) => {
          try {
            fn();
          } catch (err) {
            console.error('[App] start hook failed:', err);
          }
        });
    },

    /* ---------- Registries ----------
       Each section adds its own pieces here instead of editing
       someone else's file. */
    registry: { widgets: [], settings: [], topbar: [] },

    /* widget = { id, title, order, render(el) }  (Nathan's dashboard shows these) */
    addDashboardWidget(widget) {
      App.registry.widgets.push(Object.assign({ order: 50 }, widget));
    },
    /* section = { id, title, order, render(el) }  (shown on the Settings page) */
    addSettingsSection(section) {
      App.registry.settings.push(Object.assign({ order: 50 }, section));
    },
    /* button = { id, order, render(el) }  (Nathan's top bar shows these) */
    addTopbarButton(button) {
      App.registry.topbar.push(Object.assign({ order: 50 }, button));
    },

    /* ---------- Toasts ----------
       App.toast('Saved!')
       App.toast('Submitted', { type: 'success', action: { label: 'View', onClick() {} } })
       type: 'info' | 'success' | 'warning' | 'danger'                       */
    toast(message, opts = {}) {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const el = document.createElement('div');
      el.className = 'toast toast-' + (opts.type || 'info');
      el.setAttribute('role', 'status');

      const text = document.createElement('div');
      text.className = 'toast-text';
      if (opts.title) {
        const strong = document.createElement('strong');
        strong.textContent = opts.title;
        text.appendChild(strong);
      }
      const body = document.createElement('span');
      body.textContent = message;
      text.appendChild(body);
      el.appendChild(text);

      if (opts.action) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-small';
        btn.textContent = opts.action.label;
        btn.addEventListener('click', () => {
          opts.action.onClick();
          close();
        });
        el.appendChild(btn);
      }
      const x = document.createElement('button');
      x.className = 'btn-icon btn-small toast-close';
      x.setAttribute('aria-label', 'Dismiss');
      x.innerHTML = '&times;';
      x.addEventListener('click', close);
      el.appendChild(x);

      root.appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));
      const timer = setTimeout(close, opts.duration || 4500);

      function close() {
        clearTimeout(timer);
        el.classList.remove('show');
        setTimeout(() => el.remove(), 250);
      }
    },
  };
})();
