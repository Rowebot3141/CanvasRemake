/* =====================================================================
   shared/settings-page.js  ·  OWNER: shared (tell the group before changing)

   The Settings page is shared: each person adds their own section with
     App.addSettingsSection({ id, title, order, render(el) })
   Current sections:
     Profile          (shared · shared/profile.js)
     Grades           (Nathan · nathan/dashboard.js)
     Appearance       (Rowe   · rowe/themes.js)
     Notifications    (Logan  · logan/notifications.js)
     Usability test   (Nathan · nathan/test-mode.js)
     Demo tools       (shared · this file)
   ===================================================================== */
(function () {
  'use strict';
  const { esc } = App.utils;

  App.router.register('/settings/:section?', {
    title: 'Settings',
    nav: 'settings',
    render(el, params) {
      const sections = App.registry.settings.slice().sort((a, b) => a.order - b.order);
      el.innerHTML =
        '<div class="page-header"><div><h1>Settings</h1><p class="muted">Make the site work and look the way you like. Everything is saved on this device.</p></div></div>' +
        '<div class="settings-layout">' +
        '<nav class="settings-nav" aria-label="Settings sections">' +
        sections.map((s) => '<button class="settings-nav-link" data-jump="' + esc(s.id) + '">' + esc(s.title) + '</button>').join('') +
        '</nav>' +
        '<div class="settings-sections">' +
        sections
          .map((s) => '<section class="card settings-section" id="settings-' + esc(s.id) + '" aria-labelledby="settings-h-' + esc(s.id) + '"><h2 id="settings-h-' + esc(s.id) + '">' + esc(s.title) + '</h2><div class="settings-body" data-section="' + esc(s.id) + '"></div></section>')
          .join('') +
        '</div></div>';

      sections.forEach((s) => {
        const body = el.querySelector('[data-section="' + s.id + '"]');
        try {
          s.render(body);
        } catch (err) {
          console.error('[settings] section "' + s.id + '" failed:', err);
          body.innerHTML = '<p class="muted">This section had an error. Check the console.</p>';
        }
      });

      el.querySelectorAll('[data-jump]').forEach((btn) =>
        btn.addEventListener('click', () => {
          document.getElementById('settings-' + btn.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' });
        })
      );
      if (params.section) {
        const target = document.getElementById('settings-' + params.section);
        if (target) setTimeout(() => target.scrollIntoView({ block: 'start' }), 0);
      }
    },
  });

  /* ---------- Demo tools (shared) ---------- */
  App.addSettingsSection({
    id: 'demo',
    title: 'Demo tools',
    order: 90,
    render(el) {
      el.innerHTML =
        '<p class="muted">This is a prototype. Classes, teachers and assignments are made up, and submissions are simulated: nothing is sent anywhere.</p>' +
        '<div class="setting-row"><div><strong>Reset demo data</strong><p class="muted small">Clears submissions, drafts, to-dos and settings on this device and restores the starting demo.</p></div>' +
        '<button class="btn btn-danger" data-reset>Reset demo</button></div>' +
        '<div class="setting-row"><div><strong>Version</strong><p class="muted small">Capstone ' + esc(App.version) + ' · last page drew in ' + App.router.lastRenderMs + ' ms</p></div></div>';
      const btn = el.querySelector('[data-reset]');
      btn.addEventListener('click', () => {
        // Two clicks instead of confirm(), which some embedded previews block.
        if (!btn.dataset.armed) {
          btn.dataset.armed = '1';
          btn.textContent = 'Click again to reset';
          setTimeout(() => {
            delete btn.dataset.armed;
            btn.textContent = 'Reset demo';
          }, 4000);
          return;
        }
        App.store.reset();
        App.emit('theme');
        App.toast('Demo data restored.', { type: 'success' });
        App.router.go('/dashboard');
      });
    },
  });
})();
