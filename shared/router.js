/* =====================================================================
   shared/router.js  ·  OWNER: shared (tell the group before changing)

   Switches pages without reloading the website (PRD NAV-4, ALL-1).
   Links look like  <a href="#/assignment/calc-4">  and the Back button
   works normally. Clicking such a link draws the page right away, even
   in previews that don't let a page change its own address.

   Add a page from your own file:
     App.router.register('/planner', {
       title: 'Planner',          // browser tab + top bar title
       nav: 'planner',            // which nav link lights up
       render(el, params) { el.innerHTML = '...'; }
     });
   ':name' parts become params:  '/course/:id/:tab?'  ->  params.id, params.tab
   Go somewhere from code:  App.router.go('/calendar')
   ===================================================================== */
(function () {
  'use strict';

  const routes = [];
  let current = null;
  let currentPath = null;

  function compile(pattern) {
    const keys = [];
    const regex = new RegExp(
      '^' +
        pattern.replace(/\/:(\w+)(\?)?/g, (_, key, optional) => {
          keys.push(key);
          return optional ? '(?:/([^/]+))?' : '/([^/]+)';
        }) +
        '/?$'
    );
    return { regex, keys };
  }

  function match(path) {
    for (const route of routes) {
      const m = route.regex.exec(path);
      if (m) {
        const params = {};
        route.keys.forEach((k, i) => {
          params[k] = m[i + 1] ? decodeURIComponent(m[i + 1]) : undefined;
        });
        return { route, params };
      }
    }
    return null;
  }

  function pathFromHash() {
    const h = location.hash;
    return h && h.indexOf('#/') === 0 ? h.slice(1) : null;
  }

  function render(path) {
    const view = document.getElementById('view');
    const found = match(path);
    const started = performance.now();

    if (!found) {
      view.innerHTML =
        '<div class="empty-state"><h1>Page not found</h1><p>That link doesn’t go anywhere yet.</p><a class="btn btn-primary" href="#/dashboard">Go to the dashboard</a></div>';
      current = { path, params: {}, route: { nav: null, title: 'Not found' } };
    } else {
      current = { path, params: found.params, route: found.route };
      try {
        found.route.render(view, found.params);
      } catch (err) {
        console.error('[router] page failed to draw:', err);
        view.innerHTML = '<div class="empty-state"><h1>Something went wrong</h1><p>Open the browser console (F12) to see the error.</p></div>';
      }
    }

    const title = typeof current.route.title === 'function' ? current.route.title(current.params) : current.route.title;
    document.title = (title ? title + ' · ' : '') + 'Canvas Remake';
    App.router.lastRenderMs = Math.round(performance.now() - started);
    App.emit('route', { path, params: current.params, nav: current.route.nav, title });
  }

  function afterNavigate() {
    window.scrollTo(0, 0);
    const view = document.getElementById('view');
    if (view) view.focus({ preventScroll: true });
  }

  /* Change page: update the address (if allowed) and draw right away */
  function navigate(path, replace) {
    currentPath = path;
    try {
      if (location.hash !== '#' + path) {
        if (replace) history.replaceState(null, '', '#' + path);
        else location.hash = path;
      }
    } catch (e) {
      /* some embedded previews block address changes; drawing still works */
    }
    render(path);
  }

  App.router = {
    lastRenderMs: 0,
    register(pattern, options) {
      routes.push(Object.assign({ pattern }, compile(pattern), options));
    },
    go(path) {
      navigate(path, false);
      afterNavigate();
    },
    /* Redraw the current page (after settings or data change). Keeps the scroll position. */
    refresh() {
      const y = window.scrollY;
      render(currentPath || '/dashboard');
      window.scrollTo(0, y);
    },
    current() {
      return current;
    },
    start() {
      // Links inside the site: draw immediately instead of waiting for the address to change
      document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="#/"]');
        if (!a || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        App.router.go(a.getAttribute('href').slice(1));
      });
      // Back / forward buttons and typed addresses
      window.addEventListener('hashchange', () => {
        const p = pathFromHash();
        if (p && p !== currentPath) {
          currentPath = p;
          render(p);
          afterNavigate();
        }
      });
      navigate(pathFromHash() || '/dashboard', true);
    },
  };
})();
