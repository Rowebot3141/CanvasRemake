/* =====================================================================
   nathan/search.js  ·  OWNER: Nathan

   Global search (PRD SRCH-1, SRCH-2).
   Opens with the top-bar button, Ctrl+K / Cmd+K, or the / key.
   Searches assignments, courses, modules, announcements and to-dos.
   Arrow keys move, Enter opens, Esc closes.

   Public:  App.search.open(), App.search.close()
   ===================================================================== */
(function () {
  'use strict';
  const { esc, icon, stripHtml } = App.utils;

  let overlay = null;
  let results = [];
  let active = 0;
  let lastFocus = null;

  /* Everything that can be found, rebuilt each time search opens */
  function buildIndex() {
    const items = [];
    App.data.assignments.forEach((a) => {
      const c = App.db.course(a.course);
      items.push({
        type: 'Assignments',
        icon: 'file',
        title: a.title,
        sub: c.short + ' · ' + App.utils.fmtDue(App.db.dueDate(a)),
        badge: App.utils.statusBadge(a),
        text: c.name + ' ' + a.module + ' ' + stripHtml(a.description),
        href: '#/assignment/' + a.id,
        color: App.db.courseColor(a.course),
      });
    });
    App.data.courses.forEach((c) => {
      items.push({
        type: 'Courses', icon: 'book', title: c.name, sub: c.teacher + ' · Period ' + App.db.period(c) + ' (' + c.day + ' day)',
        text: c.short + ' ' + c.teacher, href: '#/course/' + c.id, color: App.db.courseColor(c.id),
      });
      c.modules.forEach((m) => {
        items.push({ type: 'Modules', icon: 'list', title: m, sub: c.name, text: c.short, href: '#/course/' + c.id + '/modules', color: App.db.courseColor(c.id) });
      });
    });
    App.data.announcements.forEach((n) => {
      const c = App.db.course(n.course);
      items.push({ type: 'Announcements', icon: 'message', title: n.title, sub: c.short, text: n.body, href: '#/course/' + c.id, color: App.db.courseColor(c.id) });
    });
    if (App.todos) {
      App.todos.getAll().forEach((t) => {
        items.push({ type: 'To-dos', icon: 'checkSquare', title: t.title, sub: t.date ? App.utils.fmtDay(App.utils.parseIso(t.date)) : 'No date', text: '', href: '#/todos', color: t.course ? App.db.courseColor(t.course) : 'var(--text-faint)' });
      });
    }
    return items;
  }

  function search(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Suggestions when the box is empty: what's due next
      const index = buildIndex();
      return App.data.assignments
        .filter((a) => App.utils.isActionable(a))
        .sort((a, b) => App.db.dueDate(a) - App.db.dueDate(b))
        .slice(0, 6)
        .map((a) => index.find((i) => i.href === '#/assignment/' + a.id))
        .map((i) => Object.assign({}, i, { type: 'Due soon' }));
    }
    const terms = q.split(/\s+/);
    return buildIndex()
      .map((item) => {
        const title = item.title.toLowerCase();
        const hay = title + ' ' + item.sub.toLowerCase() + ' ' + item.text.toLowerCase();
        if (!terms.every((t) => hay.includes(t))) return null;
        let score = 0;
        if (title.startsWith(q)) score += 6;
        if (title.includes(q)) score += 4;
        terms.forEach((t) => {
          if (title.includes(t)) score += 2;
        });
        if (item.type === 'Courses') score += 1;
        return Object.assign({ score }, item);
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 24);
  }

  function highlight(text, query) {
    const safe = esc(text);
    const terms = query.trim().split(/\s+/).filter((t) => t.length > 1).map((t) => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!terms.length) return safe;
    return safe.replace(new RegExp('(' + terms.join('|') + ')', 'gi'), '<mark>$1</mark>');
  }

  function renderResults(query) {
    results = search(query);
    active = 0;
    const list = overlay.querySelector('.search-results');
    if (!results.length) {
      list.innerHTML = '<div class="empty-small">No results for “' + esc(query) + '”</div>';
      return;
    }
    let html = '';
    let group = null;
    results.forEach((r, i) => {
      if (r.type !== group) {
        group = r.type;
        html += '<div class="search-group">' + esc(group) + '</div>';
      }
      html +=
        '<a class="search-item" role="option" id="sr-' + i + '" href="' + r.href + '" data-index="' + i + '" style="--c:' + r.color + '">' +
        '<span class="search-icon">' + icon(r.icon, 18) + '</span>' +
        '<span class="search-text"><span class="search-title">' + highlight(r.title, query) + '</span><span class="search-sub"><span class="dot"></span>' + esc(r.sub) + '</span></span>' +
        (r.badge || '') +
        '</a>';
    });
    list.innerHTML = html;
    setActive(0);
  }

  function setActive(i) {
    if (!results.length) return;
    active = (i + results.length) % results.length;
    overlay.querySelectorAll('.search-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.index) === active));
    const el = overlay.querySelector('#sr-' + active);
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
      overlay.querySelector('.search-input').setAttribute('aria-activedescendant', 'sr-' + active);
    }
  }

  function open() {
    if (overlay) return;
    lastFocus = document.activeElement;
    overlay = document.createElement('div');
    overlay.className = 'search-overlay';
    overlay.innerHTML =
      '<div class="search-dialog" role="dialog" aria-modal="true" aria-label="Search">' +
      '<div class="search-box">' + icon('search') +
      '<input class="search-input" type="search" placeholder="Search assignments, courses, modules…" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="search-results" autocomplete="off" />' +
      '<span class="kbd">Esc</span></div>' +
      '<div class="search-results" id="search-results" role="listbox"></div>' +
      '<div class="search-footer"><span><span class="kbd">↑</span> <span class="kbd">↓</span> move</span><span><span class="kbd">Enter</span> open</span><span><span class="kbd">Esc</span> close</span></div>' +
      '</div>';
    document.getElementById('overlay-root').appendChild(overlay);

    const input = overlay.querySelector('.search-input');
    input.addEventListener('input', () => renderResults(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(active + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(active - 1);
      } else if (e.key === 'Enter' && results[active]) {
        e.preventDefault();
        const href = results[active].href;
        close();
        App.router.go(href.slice(1));
      }
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
      if (e.target.closest('.search-item')) close();
    });
    renderResults('');
    input.focus();
  }

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      overlay ? close() : open();
    } else if (e.key === '/' && !typing && !overlay) {
      e.preventDefault();
      open();
    } else if (e.key === 'Escape' && overlay) {
      close();
    }
  });

  App.search = { open, close };
})();
