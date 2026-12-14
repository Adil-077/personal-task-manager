/*
 * Personal Task Manager — vanilla JavaScript, no dependencies.
 *
 * The top half is pure task logic (storage-agnostic functions that can be
 * unit-tested in Node). The bottom half wires it to the DOM and only runs
 * in a browser.
 */
"use strict";

/* ------------------------------------------------------------------ *
 * Storage
 * ------------------------------------------------------------------ */

const STORAGE_KEY = "personal-task-manager-tasks-v1";
const VALID_FILTERS = ["all", "active", "completed"];

/** Generate a unique id (crypto.randomUUID where available, else fallback). */
function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return (
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10)
  );
}

/**
 * Load tasks from a storage object (defaults to localStorage).
 * Corrupt / unexpected data yields an empty list instead of crashing.
 * @param {{getItem: function(string): (string|null)}} [storage]
 * @returns {Array<{id: string, title: string, completed: boolean, createdAt: number}>}
 */
function loadTasks(storage) {
  try {
    const raw = (storage || window.localStorage).getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Drop malformed entries rather than trusting stored shape blindly.
    return parsed.filter(
      (t) =>
        t &&
        typeof t.id === "string" &&
        typeof t.title === "string" &&
        typeof t.completed === "boolean"
    );
  } catch {
    return []; // storage unavailable (e.g. private mode) or bad JSON
  }
}

/**
 * Persist tasks. Returns false instead of throwing when storage is full /
 * unavailable, so the UI can keep working in-memory.
 * @returns {boolean} whether the save succeeded
 */
function saveTasks(tasks, storage) {
  try {
    (storage || window.localStorage).setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ *
 * Pure task operations (never mutate their input)
 * ------------------------------------------------------------------ */

/** @returns {{task: object} | {error: string}} */
function createTask(title) {
  const clean = typeof title === "string" ? title.trim() : "";
  if (!clean) return { error: "Please enter a task." };
  if (clean.length > 200) return { error: "Task is too long (max 200 characters)." };
  return {
    task: { id: createId(), title: clean, completed: false, createdAt: Date.now() },
  };
}

function addTask(tasks, title) {
  const result = createTask(title);
  if (result.error) return { error: result.error, tasks };
  return { tasks: [...tasks, result.task] };
}

function toggleTask(tasks, id) {
  return tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
}

/** @returns {{tasks: Array} | {error: string, tasks: Array}} */
function editTask(tasks, id, title) {
  const clean = typeof title === "string" ? title.trim() : "";
  if (!clean) return { error: "Task cannot be empty.", tasks };
  if (clean.length > 200) return { error: "Task is too long (max 200 characters).", tasks };
  return { tasks: tasks.map((t) => (t.id === id ? { ...t, title: clean } : t)) };
}

function deleteTask(tasks, id) {
  return tasks.filter((t) => t.id !== id);
}

function clearCompleted(tasks) {
  return tasks.filter((t) => !t.completed);
}

function filterTasks(tasks, filter) {
  switch (filter) {
    case "active":
      return tasks.filter((t) => !t.completed);
    case "completed":
      return tasks.filter((t) => t.completed);
    default: // "all" and anything unknown
      return [...tasks];
  }
}

function countTasks(tasks) {
  const completed = tasks.filter((t) => t.completed).length;
  return { all: tasks.length, active: tasks.length - completed, completed };
}

/* Export for Node tests; harmless in the browser. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    STORAGE_KEY,
    VALID_FILTERS,
    createId,
    loadTasks,
    saveTasks,
    createTask,
    addTask,
    toggleTask,
    editTask,
    deleteTask,
    clearCompleted,
    filterTasks,
    countTasks,
  };
}

/* ------------------------------------------------------------------ *
 * DOM wiring (browser only)
 * ------------------------------------------------------------------ */
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", init);
}

function init() {
  const form = document.getElementById("add-form");
  const input = document.getElementById("task-input");
  const formError = document.getElementById("form-error");
  const list = document.getElementById("task-list");
  const emptyState = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptyText = document.getElementById("empty-text");
  const clearCompletedBtn = document.getElementById("clear-completed");
  const progressWrap = document.getElementById("progress-wrap");
  const progressFill = document.getElementById("progress-fill");
  const progressLabel = document.getElementById("progress-label");
  const remainingLabel = document.getElementById("remaining-label");
  const progressBarWrap = document.getElementById("progress-bar-wrap");
  const filterButtons = [...document.querySelectorAll(".filter-btn")];

  let tasks = loadTasks();
  let filter = "all";
  let editingId = null; // task currently being edited inline, if any

  function persist() {
    if (!saveTasks(tasks)) {
      showFormError("Could not save to localStorage — changes may be lost when you reload.");
    }
  }

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  /* ---------------- Rendering ---------------- */

  function render() {
    const counts = countTasks(tasks);
    document.getElementById("count-all").textContent = counts.all;
    document.getElementById("count-active").textContent = counts.active;
    document.getElementById("count-completed").textContent = counts.completed;

    for (const btn of filterButtons) {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    }

    clearCompletedBtn.hidden = counts.completed === 0;

    const pct = counts.all === 0 ? 0 : Math.round((counts.completed / counts.all) * 100);
    progressWrap.hidden = counts.all === 0;
    progressFill.style.width = pct + "%";
    progressLabel.textContent = pct + "% complete";
    remainingLabel.textContent =
      counts.active === 0
        ? "All done 🎉"
        : counts.active === 1
          ? "1 task remaining"
          : counts.active + " tasks remaining";
    progressBarWrap.setAttribute("aria-valuenow", String(pct));

    // Rebuild the list. User text is always set via textContent, so task
    // titles can never inject HTML.
    list.replaceChildren();
    for (const task of filterTasks(tasks, filter)) {
      list.appendChild(task.id === editingId ? buildEditRow(task) : buildTaskRow(task));
    }

    const visible = filterTasks(tasks, filter).length;
    emptyState.hidden = visible !== 0;
    if (visible === 0) {
      if (counts.all === 0) {
        emptyTitle.textContent = "No tasks yet";
        emptyText.textContent = "Add your first task above to get started.";
      } else if (filter === "active") {
        emptyTitle.textContent = "Nothing active";
        emptyText.textContent = "All of your tasks are completed. Nice work!";
      } else if (filter === "completed") {
        emptyTitle.textContent = "Nothing completed yet";
        emptyText.textContent = "Complete a task and it will show up here.";
      }
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function actionButton(label, className, onClick, ariaLabel) {
    const btn = el("button", "task-btn " + className, label);
    btn.type = "button";
    btn.setAttribute("aria-label", ariaLabel);
    btn.addEventListener("click", onClick);
    return btn;
  }

  function buildTaskRow(task) {
    const li = el("li", "task-item" + (task.completed ? " is-completed" : ""));

    const checkbox = el("button", "checkbox", "✓");
    checkbox.type = "button";
    checkbox.setAttribute("role", "checkbox");
    checkbox.setAttribute("aria-checked", String(task.completed));
    checkbox.setAttribute(
      "aria-label",
      (task.completed ? "Mark as active: " : "Mark as completed: ") + task.title
    );
    checkbox.addEventListener("click", () => {
      tasks = toggleTask(tasks, task.id);
      persist();
      render();
    });

    const title = el("span", "task-title", task.title);
    title.title = "Double-click to edit";
    title.addEventListener("dblclick", () => startEdit(task.id));

    const actions = el("div", "task-actions");
    actions.append(
      actionButton("Edit", "", () => startEdit(task.id), "Edit task: " + task.title),
      actionButton(
        "Delete",
        "danger",
        () => {
          tasks = deleteTask(tasks, task.id);
          if (editingId === task.id) editingId = null;
          persist();
          render();
        },
        "Delete task: " + task.title
      )
    );

    li.append(checkbox, title, actions);
    return li;
  }

  function buildEditRow(task) {
    const li = el("li", "task-item");
    const editInput = el("input", "edit-input");
    editInput.type = "text";
    editInput.value = task.title;
    editInput.maxLength = 200;
    editInput.setAttribute("aria-label", "Edit task");

    const error = el("span", "edit-error");
    error.hidden = true;

    function commit() {
      const result = editTask(tasks, task.id, editInput.value);
      if (result.error) {
        error.textContent = result.error;
        error.hidden = false;
        editInput.focus();
        editInput.select();
        return;
      }
      tasks = result.tasks;
      editingId = null;
      persist();
      render();
    }

    function cancel() {
      editingId = null;
      render();
    }

    editInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") commit();
      else if (e.key === "Escape") cancel();
    });

    const actions = el("div", "task-actions");
    actions.append(
      actionButton("Save", "", commit, "Save changes"),
      actionButton("Cancel", "", cancel, "Cancel editing")
    );

    li.append(editInput, error, actions);

    // Focus + select once the row is actually in the document.
    requestAnimationFrame(() => {
      editInput.focus();
      editInput.select();
    });
    return li;
  }

  function startEdit(id) {
    editingId = id;
    render();
  }

  /* ---------------- Events ---------------- */

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const result = addTask(tasks, input.value);
    if (result.error) {
      showFormError(result.error);
      input.focus();
      return;
    }
    tasks = result.tasks;
    input.value = "";
    showFormError("");
    persist();
    // If the new (active) task isn't visible under the current filter, switch to All.
    if (filter === "completed") filter = "all";
    render();
    input.focus();
  });

  input.addEventListener("input", () => showFormError(""));

  for (const btn of filterButtons) {
    btn.addEventListener("click", () => {
      filter = VALID_FILTERS.includes(btn.dataset.filter) ? btn.dataset.filter : "all";
      editingId = null; // leaving the view cancels any inline edit
      render();
    });
  }

  clearCompletedBtn.addEventListener("click", () => {
    tasks = clearCompleted(tasks);
    persist();
    render();
  });

  render();
}
