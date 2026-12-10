/* =====================================================================
   rowe/themes.js  ·  OWNER: Rowe

   Themes and colors (PRD THM-1 to THM-6):
   - 7 preset themes (colors live in rowe/themes.css)
   - "Match my device" light/dark
   - Accent color: swatches or any custom color
   - Per-course colors
   - Compact spacing, larger text, reduced motion
   Adds: the sun/moon button in the top bar, and Settings > Appearance.

   Public:  App.themes.apply(), App.themes.setTheme(id), App.themes.toggleDark()
   Fires:   App.emit('theme') after any change
   ===================================================================== */
(function () {
  'use strict';
  const { esc, icon } = App.utils;
  const root = document.documentElement;

  const THEMES = [
    { id: 'light', name: 'Light', dark: false, bg: '#f5f6f8', surface: '#ffffff', text: '#1b2230' },
    { id: 'dark', name: 'Dark', dark: true, bg: '#0f1318', surface: '#181c23', text: '#e6e9ef' },
    { id: 'midnight', name: 'Midnight', dark: true, bg: '#000000', surface: '#0c0c0e', text: '#f2f2f4' },
    { id: 'contrast', name: 'High Contrast', dark: false, bg: '#ffffff', surface: '#ffffff', text: '#000000' },
    { id: 'sepia', name: 'Sepia', dark: false, bg: '#f3ead6', surface: '#fbf6ea', text: '#3b2f22' },
    { id: 'ocean', name: 'Ocean', dark: true, bg: '#0a1b27', surface: '#0f2636', text: '#e1eff9' },
    { id: 'forest', name: 'Forest', dark: false, bg: '#edf2ea', surface: '#fbfdf9', text: '#1e2b1c' },
  ];

  const ACCENTS = ['#4f6bed', '#7048e8', '#d6336c', '#e8590c', '#e0a100', '#2b8a3e', '#0c8599', '#1c7ed6', '#495057'];

  const systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function settings() {
    return App.store.get('settings');
  }

  function effectiveTheme() {
    const s = settings();
    if (s.followSystem && systemDark) return systemDark.matches ? 'dark' : 'light';
    return s.theme;
  }

  function isDark() {
    const t = THEMES.find((x) => x.id === effectiveTheme());
    return t ? t.dark : false;
  }

  /* Black or white text, whichever reads better on the accent color */
  function textOn(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.4 ? '#111111' : '#ffffff';
  }

  function apply() {
    const s = settings();
    root.setAttribute('data-app-theme', effectiveTheme());
    root.style.setProperty('--accent', s.accent);
    root.style.setProperty('--accent-text', textOn(s.accent));
    root.setAttribute('data-density', s.density);
    root.setAttribute('data-large-text', String(!!s.largeText));
    root.setAttribute('data-reduced-motion', String(!!s.reducedMotion));
    const toggle = document.querySelector('[data-app-theme-toggle]');
    if (toggle) {
      toggle.innerHTML = icon(isDark() ? 'sun' : 'moon');
      toggle.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
    }
  }

  function change(fn) {
    App.store.update('settings', fn);
    apply();
    App.emit('theme');
  }

  function setTheme(id) {
    change((s) => {
      s.theme = id;
      s.followSystem = false;
    });
  }

  function toggleDark() {
    setTheme(isDark() ? 'light' : 'dark');
  }

  /* ---------- Top bar button ---------- */
  App.addTopbarButton({
    id: 'theme',
    order: 10,
    render(el) {
      el.innerHTML = '<button class="btn-icon" data-app-theme-toggle></button>';
      el.querySelector('button').addEventListener('click', toggleDark);
      apply();
    },
  });

  /* ---------- Settings > Appearance ---------- */
  function renderSettings(el) {
    const s = settings();
    const current = effectiveTheme();
    el.innerHTML =
      '<h3 class="label">Theme</h3>' +
      '<div class="theme-grid">' +
      THEMES.map(
        (t) =>
          '<button class="theme-card" data-set-theme="' + t.id + '" aria-pressed="' + (t.id === current && !s.followSystem) + '" style="--pv-bg:' + t.bg + ';--pv-surface:' + t.surface + ';--pv-text:' + t.text + '">' +
          '<span class="theme-preview"><span class="pv-side"></span><span class="pv-main"><span class="pv-bar"></span><span class="pv-line"></span><span class="pv-line short"></span></span></span>' +
          '<span class="theme-name">' + esc(t.name) + '</span></button>'
      ).join('') +
      '</div>' +
      '<div class="setting-row"><div><strong>Match my device</strong><p class="muted small">Use light or dark to match your computer or phone.</p></div>' +
      '<label class="toggle"><input type="checkbox" data-follow ' + (s.followSystem ? 'checked' : '') + '><span></span><span class="sr-only">Match my device</span></label></div>' +

      '<h3 class="label appearance-heading">Accent color</h3>' +
      '<div class="swatches">' +
      ACCENTS.map((c) => '<button class="swatch" style="--sw:' + c + '" data-accent="' + c + '" aria-label="Accent ' + c + '" aria-pressed="' + (c.toLowerCase() === s.accent.toLowerCase()) + '"></button>').join('') +
      '<label class="swatch swatch-custom" title="Pick any color">' + icon('palette', 18) + '<input type="color" data-accent-custom value="' + esc(s.accent) + '" aria-label="Custom accent color"></label>' +
      '</div>' +

      '<h3 class="label appearance-heading">Course colors</h3>' +
      '<div class="course-colors">' +
      App.data.courses
        .map(
          (c) =>
            '<label class="course-color-row"><input type="color" data-course-color="' + c.id + '" value="' + esc(App.db.courseColor(c.id)) + '"><span>' + esc(c.name) + '</span></label>'
        )
        .join('') +
      '</div>' +
      '<button class="btn btn-small" data-reset-colors>Reset course colors</button>' +

      '<h3 class="label appearance-heading">Display</h3>' +
      '<div class="setting-row"><div><strong>Spacing</strong><p class="muted small">Compact fits more on the screen.</p></div>' +
      '<select class="select select-auto" data-density><option value="comfortable"' + (s.density === 'comfortable' ? ' selected' : '') + '>Comfortable</option><option value="compact"' + (s.density === 'compact' ? ' selected' : '') + '>Compact</option></select></div>' +
      '<div class="setting-row"><div><strong>Larger text</strong></div><label class="toggle"><input type="checkbox" data-large ' + (s.largeText ? 'checked' : '') + '><span></span><span class="sr-only">Larger text</span></label></div>' +
      '<div class="setting-row"><div><strong>Reduce motion</strong><p class="muted small">Turns off animations.</p></div><label class="toggle"><input type="checkbox" data-motion ' + (s.reducedMotion ? 'checked' : '') + '><span></span><span class="sr-only">Reduce motion</span></label></div>';

    const redraw = () => renderSettings(el);

    el.querySelectorAll('[data-set-theme]').forEach((b) =>
      b.addEventListener('click', () => {
        setTheme(b.dataset.setTheme);
        redraw();
      })
    );
    el.querySelector('[data-follow]').addEventListener('change', (e) => {
      change((st) => {
        st.followSystem = e.target.checked;
      });
      redraw();
    });
    el.querySelectorAll('[data-accent]').forEach((b) =>
      b.addEventListener('click', () => {
        change((st) => {
          st.accent = b.dataset.accent;
        });
        redraw();
      })
    );
    const custom = el.querySelector('[data-accent-custom]');
    custom.addEventListener('input', () => root.style.setProperty('--accent', custom.value)); // live preview
    custom.addEventListener('change', () => {
      change((st) => {
        st.accent = custom.value;
      });
      redraw();
    });
    el.querySelectorAll('[data-course-color]').forEach((input) =>
      input.addEventListener('change', () => {
        change((st) => {
          st.courseColors[input.dataset.courseColor] = input.value;
        });
      })
    );
    el.querySelector('[data-reset-colors]').addEventListener('click', () => {
      change((st) => {
        st.courseColors = {};
      });
      redraw();
    });
    el.querySelector('[data-density]').addEventListener('change', (e) =>
      change((st) => {
        st.density = e.target.value;
      })
    );
    el.querySelector('[data-large]').addEventListener('change', (e) =>
      change((st) => {
        st.largeText = e.target.checked;
      })
    );
    el.querySelector('[data-motion]').addEventListener('change', (e) =>
      change((st) => {
        st.reducedMotion = e.target.checked;
      })
    );
  }

  App.addSettingsSection({ id: 'appearance', title: 'Appearance', order: 10, render: renderSettings });

  /* Follow the device when it switches light/dark */
  if (systemDark && systemDark.addEventListener) {
    systemDark.addEventListener('change', () => {
      if (settings().followSystem) {
        apply();
        App.emit('theme');
      }
    });
  }

  App.onStart(apply, 1);
  App.on('store:change', ({ key }) => {
    if (key === '*') apply(); // demo reset
  });

  App.themes = { apply, setTheme, toggleDark, isDark, THEMES, ACCENTS };
})();
