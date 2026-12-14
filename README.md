# Personal Task Manager

A complete, responsive task manager built with **plain HTML, CSS, and vanilla
JavaScript** — no frameworks, no build step, no dependencies.

## Features

- **Add** tasks (button or `Enter`), with validation (empty titles rejected, max 200 chars)
- **Edit** tasks inline — via the Edit button or double-clicking the title;
  `Enter` saves, `Esc` cancels
- **Delete** individual tasks, or **Clear completed** in one click
- **Mark complete/active** with an accessible checkbox toggle
- **Filters:** All / Active / Completed, with live counts on each filter
- **Persistence:** tasks are saved to `localStorage`
  (key: `personal-task-manager-tasks-v1`) and restored on reload
- **Progress bar** showing completion percentage and remaining tasks
- **Dark, modern theme** with a subtle gradient background
- **Fully responsive** — the layout stacks gracefully on mobile (full-width
  add button, segmented filters, 40px+ tap targets)
- **Accessible:** labels, `aria-pressed`/`aria-checked`/`progressbar` roles,
  visible focus outlines, keyboard support, `prefers-reduced-motion` respected
- **Safe:** task titles are always inserted with `textContent`, never as HTML,
  so titles containing markup can't inject scripts

## Project structure

```
task-manager/
├── index.html          # Page markup: header, add form, filters, list, empty state
├── css/
│   └── style.css       # All styling: dark theme (CSS variables), layout, responsive rules
├── js/
│   └── app.js          # Task logic (pure functions) + DOM wiring/rendering
├── tests/
│   ├── app.test.js     # Unit tests for the pure logic (Node, no dependencies)
│   └── dom.test.js     # DOM integration tests using a tiny built-in fake DOM
└── README.md
```

In `js/app.js` the logic is split in two layers:

1. **Pure functions** — `addTask`, `toggleTask`, `editTask`, `deleteTask`,
   `clearCompleted`, `filterTasks`, `countTasks`, `loadTasks`, `saveTasks`.
   They never mutate their inputs and are exported for Node tests.
2. **DOM wiring** — runs only in the browser: renders the list, handles
   events, inline editing, and persistence.

## How to run

No installation or build is needed. Either:

**Option A — just open the file**

Open `index.html` directly in your browser.

**Option B — local web server (recommended)**

```bash
cd task-manager
python3 -m http.server 8000
# then visit http://localhost:8000
```

Any static server works (`npx serve`, `php -S localhost:8000`, VS Code Live
Server, …).

> Note: tasks are stored per-browser-origin in `localStorage`, so they are
> private to your machine/browser and persist between reloads. Clearing
> browser site data removes them.

## Tests

Requires Node.js (any recent version). No packages to install:

```bash
node tests/app.test.js   # 16 unit tests: logic, filters, storage edge cases
node tests/dom.test.js   # 11 integration tests: add/edit/delete/toggle/filter
                         # flows driven against the real index.html + app.js
```

The DOM tests build a minimal fake DOM from the actual `index.html`, load the
real `js/app.js`, and simulate form submits, clicks, and key presses — so
mismatches between the markup and the script fail the tests. They also cover
corrupt/malformed `localStorage` data, storage failures, and HTML-injection
safety of task titles.

## Customisation

- **Colours/theme:** edit the CSS variables at the top of `css/style.css`
  (`--bg`, `--accent`, `--success`, …).
- **Storage key:** change `STORAGE_KEY` in `js/app.js`.
- **Task limits:** the 200-character limit lives in `createTask`/`editTask`
  in `js/app.js` (and the `maxlength` attributes in `index.html`).
