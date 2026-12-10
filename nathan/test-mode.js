/* =====================================================================
   nathan/test-mode.js  ·  OWNER: Nathan

   Usability test timer (PRD TEST-1). From Settings > Usability test,
   pick a task and press Start. A small bar counts seconds and clicks.
   It stops by itself when the task is done (tasks 1, 2 and 4), or when
   the observer presses Stop. Results can be copied as CSV for a
   spreadsheet.
   ===================================================================== */
(function () {
  'use strict';
  const { esc, icon } = App.utils;

  const TASKS = [
    { id: 1, text: 'Find what’s due next and open its submission page' },
    { id: 2, text: 'Submit a text answer for an assignment due tomorrow' },
    { id: 3, text: 'Find this week’s B-day assignments on the calendar' },
    { id: 4, text: 'Switch to dark mode and change the accent color' },
  ];

  let run = null; // { task, startedAt, clicks, timer, startAccent }
  let bar = null;

  function start(taskId) {
    if (run) stop(false);
    const s = App.store.get('settings');
    run = { task: taskId, startedAt: Date.now(), clicks: 0, startAccent: s.accent, timer: null };
    App.router.go('/dashboard');
    bar = document.createElement('div');
    bar.className = 'test-bar';
    bar.innerHTML =
      '<span class="test-dot"></span><span class="test-task">Task ' + taskId + '</span>' +
      '<span class="test-stats"><span data-secs>0 s</span> · <span data-clicks>0 clicks</span></span>' +
      '<button class="btn btn-small" data-done>Done</button><button class="btn btn-small btn-ghost" data-cancel>Cancel</button>';
    document.body.appendChild(bar);
    bar.querySelector('[data-done]').addEventListener('click', () => stop(true));
    bar.querySelector('[data-cancel]').addEventListener('click', () => stop(false, true));
    run.timer = setInterval(update, 250);
    App.toast(TASKS[taskId - 1].text, { title: 'Test started · Task ' + taskId, duration: 3500 });
  }

  function update() {
    if (!run || !bar) return;
    const secs = Math.round((Date.now() - run.startedAt) / 1000);
    bar.querySelector('[data-secs]').textContent = secs + ' s';
    bar.querySelector('[data-clicks]').textContent = App.utils.plural(run.clicks, 'click');
  }

  function stop(completed, cancelled) {
    if (!run) return;
    clearInterval(run.timer);
    const result = {
      task: run.task,
      seconds: Math.round((Date.now() - run.startedAt) / 100) / 10,
      clicks: run.clicks,
      completed: !!completed,
      finishedAt: new Date().toISOString(),
    };
    run = null;
    if (bar) bar.remove();
    bar = null;
    if (cancelled) return;
    App.store.update('testRuns', (list) => list.concat(result));
    App.toast(result.seconds + ' seconds, ' + App.utils.plural(result.clicks, 'click'), { title: 'Task ' + result.task + (result.completed ? ' complete' : ' stopped'), type: 'success', duration: 6000 });
  }

  /* Count every click except clicks on the test bar itself */
  document.addEventListener(
    'click',
    (e) => {
      if (run && !(bar && bar.contains(e.target))) run.clicks++;
    },
    true
  );

  /* Automatic finish lines */
  App.on('route', ({ path }) => {
    if (run && run.task === 1 && path.indexOf('/assignment/') === 0) setTimeout(() => stop(true), 300);
  });
  App.on('submission', () => {
    if (run && run.task === 2) setTimeout(() => stop(true), 300);
  });
  App.on('theme', () => {
    if (!run || run.task !== 4) return;
    const s = App.store.get('settings');
    const dark = ['dark', 'midnight', 'ocean'].includes(document.documentElement.getAttribute('data-app-theme'));
    if (dark && s.accent !== run.startAccent) setTimeout(() => stop(true), 300);
  });

  function toCSV(runs) {
    const head = 'task,description,seconds,clicks,completed,finished_at';
    const rows = runs.map((r) => [r.task, '"' + TASKS[r.task - 1].text.replace(/"/g, '""') + '"', r.seconds, r.clicks, r.completed, r.finishedAt].join(','));
    return [head].concat(rows).join('\n');
  }

  App.addSettingsSection({
    id: 'testing',
    title: 'Usability test',
    order: 80,
    render(el) {
      const runs = App.store.get('testRuns');
      el.innerHTML =
        '<p class="muted">For classmate testing. Each task starts from the dashboard and counts seconds and clicks. Run the same tasks in Canvas with a stopwatch to compare.</p>' +
        '<div class="test-start"><label class="field"><span>Task</span><select class="select" data-task>' +
        TASKS.map((t) => '<option value="' + t.id + '">' + t.id + '. ' + esc(t.text) + '</option>').join('') +
        '</select></label><button class="btn btn-primary" data-start>' + icon('timer', 18) + 'Start test</button></div>' +
        '<h3 class="section-title">Results (' + runs.length + ')</h3>' +
        (runs.length
          ? '<div class="table-wrap"><table class="table"><thead><tr><th>Task</th><th>Seconds</th><th>Clicks</th><th>Finished</th></tr></thead><tbody>' +
            runs
              .slice()
              .reverse()
              .map((r) => '<tr><td>' + r.task + '</td><td>' + r.seconds + '</td><td>' + r.clicks + '</td><td>' + (r.completed ? 'Yes' : 'Stopped') + '</td></tr>')
              .join('') +
            '</tbody></table></div><div class="row row-wrap"><button class="btn btn-small" data-copy>Copy as CSV</button><button class="btn btn-small btn-danger" data-clear>Clear results</button></div>'
          : '<div class="empty-small">No test runs yet.</div>');

      el.querySelector('[data-start]').addEventListener('click', () => start(Number(el.querySelector('[data-task]').value)));
      const copy = el.querySelector('[data-copy]');
      if (copy)
        copy.addEventListener('click', () => {
          const csv = toCSV(App.store.get('testRuns'));
          const done = () => App.toast('Results copied. Paste them into a spreadsheet.', { type: 'success' });
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(csv).then(done, () => fallbackCopy(csv, done));
          } else fallbackCopy(csv, done);
        });
      const clear = el.querySelector('[data-clear]');
      if (clear)
        clear.addEventListener('click', () => {
          App.store.set('testRuns', []);
          App.router.refresh();
        });
    },
  });

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done();
    } catch (e) {
      App.toast('Copy failed. Select the table and copy it instead.', { type: 'warning' });
    }
    ta.remove();
  }

  App.testMode = { start, stop, TASKS };
})();
