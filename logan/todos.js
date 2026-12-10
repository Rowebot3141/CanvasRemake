/* =====================================================================
   logan/todos.js  ·  OWNER: Logan

   Personal to-dos next to schoolwork (PRD TODO-1, TODO-2).
   A to-do is { id, title, date: 'YYYY-MM-DD' | null, course: id | null,
                minutes: number | null, done: boolean }
   They appear on this page, the calendar, the dashboard widget and in
   Rowe's planner.

   Public:  App.todos.getAll(), add(todo), update(id, changes),
            remove(id), toggle(id)
   Fires:   App.emit('todos') after any change
   ===================================================================== */
(function () {
  'use strict';
  const U = App.utils;
  const { esc, icon } = U;

  /* ---------- Data ---------- */
  function getAll() {
    return App.store.get('todos');
  }
  function save(list) {
    App.store.set('todos', list);
    App.emit('todos');
  }
  function add(todo) {
    const item = {
      id: U.uid('todo'),
      title: String(todo.title || '').trim(),
      date: todo.date || null,
      course: todo.course || null,
      minutes: todo.minutes ? Number(todo.minutes) : null,
      done: false,
    };
    if (!item.title) return null;
    save(getAll().concat(item));
    return item;
  }
  function update(id, changes) {
    save(getAll().map((t) => (t.id === id ? Object.assign({}, t, changes) : t)));
  }
  function remove(id) {
    save(getAll().filter((t) => t.id !== id));
  }
  function toggle(id) {
    const t = getAll().find((x) => x.id === id);
    if (t) update(id, { done: !t.done });
  }

  /* ---------- Shared bits ---------- */
  function whenLabel(t) {
    if (!t.date) return 'No date';
    const d = U.parseIso(t.date);
    const diff = U.dayDiff(new Date(), d);
    if (diff < 0) return 'Overdue · ' + U.fmtDate(d);
    return U.fmtDay(d);
  }

  function rowHTML(t) {
    const color = t.course ? App.db.courseColor(t.course) : 'var(--text-faint)';
    const overdue = t.date && !t.done && U.dayDiff(new Date(), U.parseIso(t.date)) < 0;
    return (
      '<li class="todo-row' + (t.done ? ' is-done' : '') + '" data-todo="' + t.id + '" style="--c:' + color + '">' +
      '<label class="todo-check"><input type="checkbox" data-toggle="' + t.id + '"' + (t.done ? ' checked' : '') + '><span class="sr-only">Done</span></label>' +
      '<div class="todo-text"><span class="todo-title">' + esc(t.title) + '</span>' +
      '<span class="todo-meta' + (overdue ? ' text-danger' : '') + '">' + icon('calendar', 14) + esc(whenLabel(t)) +
      (t.course ? ' · <span class="dot"></span>' + esc(App.db.course(t.course).short) : '') +
      (t.minutes ? ' · ' + U.fmtMinutes(t.minutes) : '') + '</span></div>' +
      '<button class="btn-icon btn-small" data-edit="' + t.id + '" aria-label="Edit ' + esc(t.title) + '">' + icon('edit', 16) + '</button>' +
      '<button class="btn-icon btn-small" data-delete="' + t.id + '" aria-label="Delete ' + esc(t.title) + '">' + icon('trash', 16) + '</button>' +
      '</li>'
    );
  }

  function courseOptions(selected) {
    return '<option value="">No class</option>' + App.data.courses.map((c) => '<option value="' + c.id + '"' + (selected === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  }

  function editFormHTML(t) {
    return (
      '<li class="todo-row todo-editing" data-todo="' + t.id + '"><form class="todo-form" data-edit-form="' + t.id + '">' +
      '<input class="input" name="task" value="' + esc(t.title) + '" aria-label="To-do" required>' +
      '<input class="input" type="date" name="date" value="' + esc(t.date || '') + '" aria-label="Date">' +
      '<select class="select" name="course" aria-label="Class">' + courseOptions(t.course) + '</select>' +
      '<input class="input" type="number" min="5" step="5" name="minutes" value="' + (t.minutes || '') + '" placeholder="Min" aria-label="Minutes">' +
      '<button class="btn btn-primary btn-small" type="submit">Save</button><button class="btn btn-small" type="button" data-cancel-edit>Cancel</button>' +
      '</form></li>'
    );
  }

  /* Wire up checkboxes, edit and delete inside any container */
  function wireRows(container, rerender) {
    container.querySelectorAll('[data-toggle]').forEach((box) =>
      box.addEventListener('change', () => {
        toggle(box.dataset.toggle);
        rerender();
      })
    );
    container.querySelectorAll('[data-delete]').forEach((b) =>
      b.addEventListener('click', () => {
        const t = getAll().find((x) => x.id === b.dataset.delete);
        remove(b.dataset.delete);
        rerender();
        App.toast(t.title, {
          title: 'To-do deleted',
          action: {
            label: 'Undo',
            onClick() {
              save(getAll().concat(t));
              rerender();
            },
          },
        });
      })
    );
    container.querySelectorAll('[data-edit]').forEach((b) =>
      b.addEventListener('click', () => {
        const t = getAll().find((x) => x.id === b.dataset.edit);
        const li = container.querySelector('[data-todo="' + t.id + '"]');
        li.outerHTML = editFormHTML(t);
        const form = container.querySelector('[data-edit-form="' + t.id + '"]');
        form.task.focus();
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          update(t.id, {
            title: form.task.value.trim() || t.title,
            date: form.date.value || null,
            course: form.course.value || null,
            minutes: form.minutes.value ? Number(form.minutes.value) : null,
          });
          rerender();
        });
        form.querySelector('[data-cancel-edit]').addEventListener('click', rerender);
      })
    );
  }

  /* ---------- Page ---------- */
  function render(el) {
    const today = U.startOfDay(new Date());
    const all = getAll();
    const open = all.filter((t) => !t.done);
    const byDate = (a, b) => (a.date || '9999') < (b.date || '9999') ? -1 : 1;
    const groups = [
      { title: 'Overdue', items: open.filter((t) => t.date && U.parseIso(t.date) < today).sort(byDate), cls: 'text-danger' },
      { title: 'Today', items: open.filter((t) => t.date && U.sameDay(U.parseIso(t.date), today)) },
      { title: 'Upcoming', items: open.filter((t) => t.date && U.parseIso(t.date) > today).sort(byDate) },
      { title: 'No date', items: open.filter((t) => !t.date) },
    ].filter((g) => g.items.length);
    const done = all.filter((t) => t.done);

    el.innerHTML =
      '<div class="page-header"><div><h1>To-dos</h1><p class="muted">Your own tasks, next to your schoolwork. They show up on the calendar and in the planner.</p></div></div>' +
      '<form class="card todo-add" data-add>' +
      '<input class="input todo-add-title" name="task" placeholder="Add a to-do, like “Study vocab”" aria-label="New to-do" required>' +
      '<input class="input" type="date" name="date" value="' + U.isoDate(today) + '" aria-label="Date">' +
      '<select class="select" name="course" aria-label="Class">' + courseOptions(null) + '</select>' +
      '<input class="input todo-min" type="number" min="5" step="5" name="minutes" placeholder="Minutes" aria-label="Minutes">' +
      '<button class="btn btn-primary" type="submit">' + icon('plus', 18) + 'Add</button>' +
      '</form>' +
      (groups.length
        ? groups.map((g) => '<h2 class="section-title ' + (g.cls || '') + '">' + g.title + ' (' + g.items.length + ')</h2><ul class="card card-flush todo-list">' + g.items.map(rowHTML).join('') + '</ul>').join('')
        : '<div class="card empty-small">All done. Add something above when it comes up.</div>') +
      (done.length
        ? '<details class="todo-done"><summary class="section-title">Done (' + done.length + ')</summary><ul class="card card-flush todo-list">' + done.map(rowHTML).join('') + '</ul>' +
          '<button class="btn btn-small" data-clear-done>Clear done</button></details>'
        : '');

    const form = el.querySelector('[data-add]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const added = add({ title: form.task.value, date: form.date.value, course: form.course.value, minutes: form.minutes.value });
      if (added) {
        App.toast(added.title, { title: 'To-do added', type: 'success', duration: 2500 });
        render(el);
        el.querySelector('[data-add]').task.focus();
      }
    });
    const clear = el.querySelector('[data-clear-done]');
    if (clear)
      clear.addEventListener('click', () => {
        save(getAll().filter((t) => !t.done));
        render(el);
      });
    wireRows(el, () => render(el));
  }

  App.router.register('/todos', { title: 'To-dos', nav: 'todos', render });

  /* ---------- Dashboard widget ---------- */
  App.addDashboardWidget({
    id: 'todos',
    title: 'To-dos',
    order: 25,
    link: { href: '#/todos', label: 'All to-dos' },
    refreshOn: ['todos'],
    render(el) {
      const today = U.startOfDay(new Date());
      const soon = getAll()
        .filter((t) => !t.done && (!t.date || U.parseIso(t.date) <= U.addDays(today, 1)))
        .sort((a, b) => ((a.date || '9999') < (b.date || '9999') ? -1 : 1))
        .slice(0, 5);
      el.innerHTML =
        (soon.length ? '<ul class="todo-list compact">' + soon.map(rowHTML).join('') + '</ul>' : '<div class="empty-small">Nothing for today or tomorrow.</div>') +
        '<form class="todo-quick" data-quick><input class="input" name="task" placeholder="Quick add for today" aria-label="Quick add a to-do for today"><button class="btn" type="submit" aria-label="Add">' + icon('plus', 18) + '</button></form>';
      const rerender = () => this.render(el);
      wireRows(el, rerender);
      el.querySelector('[data-quick]').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = e.target.task;
        if (add({ title: input.value, date: U.isoDate(today) })) {
          const fresh = el.querySelector('[data-quick] input');
          if (fresh) fresh.focus();
        }
      });
    },
  });

  App.todos = { getAll, add, update, remove, toggle, rowHTML, wireRows };
})();
