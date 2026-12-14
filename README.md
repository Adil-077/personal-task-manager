# Personal Task Manager

A lightweight, responsive task management web application built using **HTML, CSS, and vanilla JavaScript**. Organize daily tasks, track your progress, and manage completed work through a clean, dark-themed interface.

**[Live Demo](https://adil-077.github.io/personal-task-manager/)** · **[GitHub Repository](https://github.com/Adil-077/personal-task-manager)**
## Preview

![Personal Task Manager Screenshot](screenshots/screenshot.png)

## Overview

Personal Task Manager is a browser-based application designed to make everyday task management simple and efficient. It provides task creation, editing, deletion, completion tracking, filtering, and persistent storage without requiring external frameworks or dependencies.

## Features

- **Task Management:** Add, edit, delete, and complete tasks.
- **Inline Editing:** Double-click a task title or use the Edit button. Press `Enter` to save or `Esc` to cancel.
- **Task Filtering:** View All, Active, or Completed tasks with live counts.
- **Progress Tracking:** Monitor completion percentage and remaining tasks through a progress bar.
- **Persistent Storage:** Automatically saves tasks using browser `localStorage`.
- **Responsive Design:** Adapts to desktop, tablet, and mobile screens.
- **Dark UI:** Modern dark theme with a subtle gradient background.
- **Keyboard Accessibility:** Keyboard interactions, visible focus indicators, and accessible controls.
- **Input Validation:** Rejects empty task titles and limits titles to 200 characters.
- **XSS Protection:** Uses `textContent` instead of unsafe HTML insertion for task titles.

## Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Styling and responsive layout |
| JavaScript (Vanilla) | Application logic and DOM manipulation |
| localStorage | Browser-based data persistence |
| Node.js | Running automated tests |

## Project Structure

task-manager/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
├── tests/
│   ├── app.test.js
│   └── dom.test.js
├── screenshots/
│   └── screenshot.png
└── README.md

## Getting Started

No installation, frameworks, or build tools are required.

### Run locally

1. Clone the repository:

```bash
git clone https://github.com/Adil-077/personal-task-manager.git
```

2. Navigate into the project:

```bash
cd personal-task-manager
```

3. Start a local server:

```bash
python3 -m http.server 8000
```

4. Open your browser at:

```text
http://localhost:8000
```

Alternatively, open `index.html` directly in your browser.

## Testing

The project includes **27 automated tests** covering application logic and DOM integration.

Run the unit tests:

```bash
node tests/app.test.js
```

Run the DOM integration tests:

```bash
node tests/dom.test.js
```

The tests cover:

- Task creation, editing, deletion, and completion.
- Filtering and task counts.
- Local storage edge cases.
- Malformed storage data and storage failures.
- DOM interactions and keyboard events.
- HTML-injection safety.

No external testing packages are required.

## Application Architecture

The JavaScript application is organized into two layers:

1. **Application Logic:** Pure functions handle task operations, filtering, counting, and storage. These functions avoid mutating their inputs and can be tested independently.
2. **DOM Integration:** Handles rendering, user interactions, inline editing, keyboard events, and browser storage.

This separation makes the application easier to test, maintain, and extend.

## Data Storage

Tasks are stored in the browser's `localStorage` under the key:

```text
personal-task-manager-tasks-v1
```

Data is stored separately for each browser origin. It persists across page reloads but is not synchronized between devices or users.

## Future Improvements

- Task deadlines and priority levels.
- Search functionality.
- Categories and task organization.
- Cloud synchronization and user accounts.

## Author

**Arham Adil**

B.Tech Computer Science and Engineering Student

- GitHub: [@Adil-077](https://github.com/Adil-077)

---

*Built with HTML, CSS, and JavaScript.*
