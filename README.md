# Canvas Remake (prototype)

A faster, better-organized and customizable student view of Canvas, built for our AI Fundamentals final project by **Rowe, Nathan and Logan**.

Version 1 runs entirely in the browser on **dummy data**. There are no logins, no server and no security yet, and submissions are simulated (saved on your own device only). See the PRD for the full requirements.

---

## Run it

**Quickest:** double-click `index.html`. It works with no installs and no internet.

**Better (auto-refresh):** in VS Code, right-click `index.html` and choose **Open with Live Server**. The page reloads every time anyone saves a file.

---

## Work on it together in real time (VS Code Live Share)

1. Everyone installs **VS Code**. When you open this folder, VS Code suggests the extensions in `.vscode/extensions.json` (Live Share, Live Server and Prettier). Click **Install All**.
2. **Rowe (host)** puts this folder in a GitHub repository and opens it in VS Code.
3. Rowe clicks **Live Share** in the bottom status bar (sign in with GitHub or Microsoft), then sends the invite link to the group chat.
4. **Nathan and Logan** open the link. VS Code opens the shared project, and everyone sees each other's edits and cursors as they type.
5. Rowe starts **Live Server** (bottom bar: *Go Live*, port 5500), then in the Live Share panel chooses **Share server** and enters `5500`. Now everyone opens <http://localhost:5500> on their own computer and sees the same running site.
6. At the end of each session, Rowe commits and pushes to GitHub with a short message, such as `Planner: add study sessions for tests`.

Notes:
- Live Share is free but Microsoft has it in maintenance mode: it works, it just doesn't get new features.
- Only the host's computer has the files during a session. If Rowe is away, someone else clones the repo and hosts.
- If school accounts can't sign in to Live Share, use a personal GitHub account, or fall back to **one GitHub branch per person** and merge into `main` every couple of days.

---

## Who owns what

Each person edits **only their own folder**, so we never fight over the same file.

| Folder | Owner | What's in it | PRD |
| --- | --- | --- | --- |
| `nathan/` | Nathan | Sidebar, top bar, phone navigation, search, dashboard, course pages, usability test timer | NAV, DASH, SRCH, CRS, TEST |
| `rowe/` | Rowe | Assignments page, assignment + submission page, themes, study planner (+ AI hook) | ASG, SUB, THM, PLN |
| `logan/` | Logan | Calendar (month, week, agenda, .ics export), to-dos, notifications | CAL, TODO, NOT |
| `shared/` + `index.html` | Everyone | The `App` object, dummy data, saving, page switching, Settings page, base styles | ALL |

**Changing anything in `shared/` or `index.html`? Say so in the group chat first.** Those files affect everyone.

```
canvas-remake/
├── index.html              page frame; loads every file in order
├── shared/
│   ├── core.js             App object, events, registries, toasts
│   ├── utils.js            dates, statuses, icons
│   ├── data.js             ALL dummy classes, assignments, announcements, bell schedule
│   ├── store.js            saves student actions in the browser
│   ├── router.js           page switching without reloads
│   ├── settings-page.js    Settings page + Demo tools
│   ├── app.js              starts the site (loaded last)
│   └── base.css            colors/spacing variables, buttons, cards, badges, forms
├── nathan/   navigation.js  search.js  dashboard.js  course-page.js  test-mode.js  layout.css  dashboard.css
├── rowe/     assignments-list.js  assignment-page.js  themes.js  planner.js  planner-ai.js  themes.css  assignments.css  planner.css
└── logan/    todos.js  calendar.js  notifications.js  calendar.css  notifications.css
```

---

## How the pieces connect

Every file is wrapped in `(function () { ... })();` so its variables stay private. Files talk to each other only through the global `App` object.

### Add a page
```js
App.router.register('/planner', {
  title: 'Planner',   // browser tab and phone top bar
  nav: 'planner',     // which nav link lights up
  render(el, params) {
    el.innerHTML = '<h1>Hello</h1>';
  },
});
// link to it with <a href="#/planner">
// ':name' parts become params: '/course/:id/:tab?'
```

### Add to someone else's screen without editing their file
```js
App.addDashboardWidget({ id, title, order, wide, link: { href, label }, refreshOn: ['todos'], render(el) {} }); // Nathan's dashboard
App.addSettingsSection({ id, title, order, render(el) {} });  // shared Settings page
App.addTopbarButton({ id, order, render(el) {} });            // Nathan's top bar
```

### Events
```js
App.on('submission', ({ id }) => { ... });  // listen
App.emit('todos');                          // announce
```
| Event | Fired by | When |
| --- | --- | --- |
| `route` | shared/router.js | a page finished drawing |
| `store:change` | shared/store.js | saved data changed (`{ key }`, `'*'` after a demo reset) |
| `submission` | rowe/assignment-page.js | an assignment was submitted |
| `feedback:seen` | rowe/assignment-page.js | graded feedback was opened |
| `theme` | rowe/themes.js | theme, accent or course colors changed |
| `planner` | rowe/planner.js | a plan item was checked off |
| `todos` | logan/todos.js | to-dos changed |
| `ready` | shared/app.js | the first page has drawn |

### Public functions each section offers
| Function | Owner | Use |
| --- | --- | --- |
| `App.assignments.rowHTML(a)` | Rowe | one assignment row (course pages use it) |
| `App.planner.getTonightPlan()` | Rowe | tonight's plan items |
| `App.themes.toggleDark()` | Rowe | switch light/dark |
| `App.todos.getAll() / add() / update() / remove() / toggle()` | Logan | personal to-dos |
| `App.notifications.unreadCount() / open()` | Logan | the bell |
| `App.calendar.exportIcs()` | Logan | download the .ics file |
| `App.search.open()` | Nathan | open search |
| `App.nav.openDrawer()` | Nathan | phone menu |
| `App.testMode.start(task)` | Nathan | usability timer |

### Shared helpers
| Helper | Use |
| --- | --- |
| `App.db.course(id)`, `App.db.assignment(id)`, `App.db.assignmentsFor(courseId)` | find data |
| `App.db.dueDate(a)`, `App.db.unlockDate(a)` | real dates from the dummy offsets |
| `App.db.dayType(date)` | `{ type: 'A' \| 'B' \| null, label }` |
| `App.db.scheduleFor(date)` | bell schedule with courses for that day |
| `App.db.courseGrade(id)`, `App.db.courseColor(id)` | grade and color |
| `App.utils.statusOf(a)` | `open`, `draft`, `submitted`, `late`, `missing`, `graded`, `locked`, `excused` |
| `App.utils.statusBadge(a)`, `App.utils.icon('calendar')` | ready-made HTML |
| `App.utils.fmtDue(date)`, `fmtDay`, `fmtTime`, `relative` | date text |
| `App.utils.esc(text)` | **always** escape text before putting it in `innerHTML` |
| `App.store.get(key)`, `App.store.update(key, fn)` | saved data |
| `App.toast(message, { title, type, action })` | pop-up message |

---

## Team rules

1. Edit only your own folder. Ask before touching `shared/` or `index.html`.
2. Use the CSS variables in `shared/base.css` (`var(--surface)`, `var(--text-muted)`, `var(--accent)`...). Never hard-code colors, or themes will break.
3. Check your pages at phone width (browser dev tools, 390 px) before you push. The one breakpoint is **768 px**.
4. Escape any text you put into HTML with `App.utils.esc()`.
5. Label anything fake as simulated in the interface.
6. Open the browser console (F12) while you work. Red errors mean something broke.

---

## Common tasks

- **Add or change dummy assignments:** edit `shared/data.js`. Dates are `[days from today, 'HH:MM']`, so the demo always looks current. Tell the group first.
- **Add a theme (Rowe):** copy a block in `rowe/themes.css`, then add it to `THEMES` in `rowe/themes.js`.
- **Start over:** Settings > Demo tools > Reset demo.
- **Run a usability test:** Settings > Usability test > pick a task > Start. Results can be copied as CSV for a spreadsheet.
- **Turn on real AI for the planner:** read the comments in `rowe/planner-ai.js`. Never put an API key in the website's code.

---

## Not in version 1

Logins and security, real Canvas or myDSD data, teacher and parent views, real file storage, email or text notifications, two-way calendar sync and a native phone app. These are planned for after the class project (see the PRD).
