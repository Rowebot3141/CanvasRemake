/* =====================================================================
   nathan/navigation.js  ·  OWNER: Nathan

   The frame around every page (PRD NAV-1 to NAV-3):
   - Sidebar on screens 768px and wider
   - Top bar: page title, today's A/B day, search, and buttons other
     sections add with App.addTopbarButton (theme toggle, bell)
   - Bottom bar + slide-out drawer on phones

   Public:  App.nav.openDrawer(), App.nav.closeDrawer(), App.nav.refresh()
   ===================================================================== */
(function () {
  'use strict';
  const { esc, icon } = App.utils;

  const MAIN_LINKS = [
    { id: 'dashboard', label: 'Dashboard', href: '#/dashboard', icon: 'home' },
    { id: 'assignments', label: 'Assignments', href: '#/assignments', icon: 'list' },
    { id: 'calendar', label: 'Calendar', href: '#/calendar', icon: 'calendar' },
    { id: 'todos', label: 'To-dos', href: '#/todos', icon: 'checkSquare' },
    { id: 'planner', label: 'Planner', href: '#/planner', icon: 'sparkle' },
  ];

  const BOTTOM_LINKS = [
    { id: 'dashboard', label: 'Home', href: '#/dashboard', icon: 'home' },
    { id: 'assignments', label: 'Assignments', href: '#/assignments', icon: 'list' },
    { id: 'calendar', label: 'Calendar', href: '#/calendar', icon: 'calendar' },
    { id: 'planner', label: 'Planner', href: '#/planner', icon: 'sparkle' },
  ];

  let lastRoute = { nav: 'dashboard', path: '/dashboard', title: 'Dashboard' };

  /* ---------- Sidebar ---------- */
  function renderSidebar() {
    const student = App.data.student;
    const profile = App.profile.get();
    const el = document.getElementById('sidebar');
    el.innerHTML =
      '<div class="sidebar-inner">' +
      '<a class="brand" href="#/dashboard"><span class="brand-mark"><img src="assets/capstone-logo.png" alt="Capstone logo" width="34" height="34" /></span><span><strong>Capstone</strong><small>' + esc(student.school) + '</small></span></a>' +
      '<button class="btn-icon sidebar-close" data-close-drawer aria-label="Close menu">' + icon('x') + '</button>' +
      '<nav class="side-nav">' +
      MAIN_LINKS.map((l) => '<a class="side-link" data-nav="' + l.id + '" href="' + l.href + '">' + icon(l.icon) + '<span>' + l.label + '</span></a>').join('') +
      '</nav>' +
      '<div class="side-heading-row"><div class="side-heading">Courses</div><button class="btn-icon" data-add-daily title="Add an every-day class" aria-label="Add an every-day class">' + icon('plus', 16) + '</button></div>' +
      '<nav class="side-nav side-courses">' +
      App.data.courses
        .map(
          (c) =>
            '<a class="side-link" data-course="' + c.id + '" href="#/course/' + c.id + '"><span class="dot" style="--c:' + App.db.courseColor(c.id) + '"></span><span class="truncate">' + esc(c.name) + '</span><span class="side-meta">' + c.day + '</span></a>'
        )
        .join('') +
      '</nav>' +
      '<div class="sidebar-bottom">' +
      '<a class="side-link" data-nav="settings" href="#/settings">' + icon('gear') + '<span>Settings</span></a>' +
      '<a class="student-card" href="#/settings/profile" title="Edit your profile">' + App.profile.avatarHTML() + '<span class="truncate"><strong>' + esc(profile.name) + '</strong><small>Grade ' + student.grade + ' · demo student</small></span></a>' +
      '</div></div>';
    el.querySelector('[data-close-drawer]').addEventListener('click', closeDrawer);
    setActive(lastRoute);
  }

  /* ---------- Top bar ---------- */
  function renderTopbar() {
    const el = document.getElementById('topbar');
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    el.innerHTML =
      '<button class="btn-icon topbar-menu" data-open-drawer aria-label="Open menu">' + icon('menu') + '</button>' +
      '<div class="topbar-title"><span class="tb-page" id="tb-page"></span><span class="tb-day" id="tb-day"></span></div>' +
      '<button class="search-trigger" data-open-search aria-label="Search (' + (isMac ? 'Command' : 'Control') + ' K)">' +
      icon('search', 18) + '<span class="search-trigger-text">Search assignments, courses…</span><span class="kbd">' + (isMac ? '⌘' : 'Ctrl') + ' K</span></button>' +
      '<div class="topbar-actions" id="topbar-actions"></div>';

    el.querySelector('[data-open-drawer]').addEventListener('click', openDrawer);
    el.querySelector('[data-open-search]').addEventListener('click', () => App.search && App.search.open());

    // Buttons other sections registered (theme toggle, notification bell, ...)
    const actions = el.querySelector('#topbar-actions');
    App.registry.topbar
      .slice()
      .sort((a, b) => a.order - b.order)
      .forEach((b) => {
        const slot = document.createElement('span');
        slot.className = 'topbar-slot';
        slot.dataset.slot = b.id;
        actions.appendChild(slot);
        try {
          b.render(slot);
        } catch (err) {
          console.error('[nav] top bar button "' + b.id + '" failed:', err);
        }
      });
    updateDay();
  }

  function updateDay() {
    const today = new Date();
    const day = App.db.dayType(today);
    const dayEl = document.getElementById('tb-day');
    if (dayEl) {
      dayEl.innerHTML = esc(App.utils.fmtDate(today, true)) + ' <span class="day-pill ' + (day.type ? 'day-' + day.type : 'day-off') + '">' + esc(day.label) + '</span>';
    }
  }

  /* ---------- Bottom bar (phones) ---------- */
  function renderBottomNav() {
    const el = document.getElementById('bottom-nav');
    el.innerHTML =
      BOTTOM_LINKS.map((l) => '<a class="bottom-link" data-nav="' + l.id + '" href="' + l.href + '">' + icon(l.icon, 22) + '<span>' + l.label + '</span></a>').join('') +
      '<button class="bottom-link" data-open-drawer>' + icon('menu', 22) + '<span>Menu</span></button>';
    el.querySelector('[data-open-drawer]').addEventListener('click', openDrawer);
  }

  /* ---------- Active link ---------- */
  function setActive(route) {
    document.querySelectorAll('[data-nav]').forEach((a) => {
      if (a.dataset.nav === route.nav) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-course]').forEach((a) => {
      const active = route.path && route.path.indexOf('/course/' + a.dataset.course) === 0;
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const page = document.getElementById('tb-page');
    if (page) page.textContent = route.title || '';
  }

  /* ---------- Drawer (phones) ---------- */
  function openDrawer() {
    document.body.classList.add('drawer-open');
    let scrim = document.getElementById('drawer-scrim');
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.id = 'drawer-scrim';
      scrim.className = 'scrim';
      scrim.addEventListener('click', closeDrawer);
      document.getElementById('overlay-root').appendChild(scrim);
    }
    const first = document.querySelector('#sidebar .side-link');
    if (first) first.focus();
  }
  function closeDrawer() {
    document.body.classList.remove('drawer-open');
    const scrim = document.getElementById('drawer-scrim');
    if (scrim) scrim.remove();
  }

  /* ---------- Wire up ---------- */
  App.onStart(() => {
    renderSidebar();
    renderTopbar();
    renderBottomNav();
  }, 10);

  App.on('route', (route) => {
    lastRoute = route;
    setActive(route);
    closeDrawer();
  });
  App.on('theme', renderSidebar); // course colors may have changed
  App.on('profile', renderSidebar); // name or picture changed
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('drawer-open')) closeDrawer();
  });

  App.nav = { openDrawer, closeDrawer, refresh: renderSidebar, updateDay };
})();
