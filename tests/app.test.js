/*
 * Unit tests for the pure logic in js/app.js — no framework, no dependencies.
 * Run:  node tests/app.test.js
 */
"use strict";

const assert = require("node:assert/strict");
const {
  STORAGE_KEY,
  createTask,
  addTask,
  toggleTask,
  editTask,
  deleteTask,
  clearCompleted,
  filterTasks,
  countTasks,
  loadTasks,
  saveTasks,
} = require("../js/app.js");

const fakeStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
};

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("  ✓ " + name);
}

console.log("createTask / addTask");
test("creates a trimmed, incomplete task", () => {
  const { task } = createTask("  Buy milk  ");
  assert.equal(task.title, "Buy milk");
  assert.equal(task.completed, false);
  assert.ok(task.id);
});
test("rejects empty / whitespace-only titles", () => {
  assert.ok(createTask("").error);
  assert.ok(createTask("   ").error);
  assert.ok(createTask(undefined).error);
});
test("rejects titles over 200 chars", () => {
  assert.ok(createTask("x".repeat(201)).error);
  assert.equal(createTask("x".repeat(200)).error, undefined);
});
test("addTask appends without mutating the original list", () => {
  const before = [];
  const { tasks } = addTask(before, "One");
  assert.equal(before.length, 0);
  assert.equal(tasks.length, 1);
});
test("addTask surfaces validation errors and keeps the list", () => {
  const { error, tasks } = addTask([], "   ");
  assert.ok(error);
  assert.deepEqual(tasks, []);
});

console.log("toggle / edit / delete");
test("toggle flips completed both ways, only for the target", () => {
  const { tasks: t1 } = addTask([], "A");
  const id = t1[0].id;
  const on = toggleTask(t1, id);
  assert.equal(on[0].completed, true);
  assert.equal(toggleTask(on, id)[0].completed, false);
  assert.equal(t1[0].completed, false); // original untouched
});
test("toggle with unknown id is a no-op in effect", () => {
  const { tasks: t1 } = addTask([], "A");
  assert.deepEqual(toggleTask(t1, "nope"), t1);
});
test("edit trims and renames; empty edit is rejected", () => {
  const { tasks: t1 } = addTask([], "Old");
  const id = t1[0].id;
  assert.equal(editTask(t1, id, "  New  ").tasks[0].title, "New");
  const bad = editTask(t1, id, "   ");
  assert.ok(bad.error);
  assert.equal(bad.tasks[0].title, "Old");
});
test("delete removes only the target task", () => {
  let { tasks } = addTask([], "A");
  tasks = addTask(tasks, "B").tasks;
  const kept = deleteTask(tasks, tasks[0].id);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].title, "B");
});

console.log("filters / counts / clear");
test("filterTasks returns all / active / completed subsets", () => {
  let { tasks } = addTask([], "A");
  tasks = addTask(tasks, "B").tasks;
  tasks = toggleTask(tasks, tasks[0].id);
  assert.equal(filterTasks(tasks, "all").length, 2);
  assert.deepEqual(filterTasks(tasks, "active").map((t) => t.title), ["B"]);
  assert.deepEqual(filterTasks(tasks, "completed").map((t) => t.title), ["A"]);
  assert.equal(filterTasks(tasks, "bogus").length, 2); // unknown -> all
});
test("countTasks tallies all/active/completed", () => {
  let { tasks } = addTask([], "A");
  tasks = addTask(tasks, "B").tasks;
  tasks = toggleTask(tasks, tasks[1].id);
  assert.deepEqual(countTasks(tasks), { all: 2, active: 1, completed: 1 });
  assert.deepEqual(countTasks([]), { all: 0, active: 0, completed: 0 });
});
test("clearCompleted keeps only active tasks", () => {
  let { tasks } = addTask([], "A");
  tasks = addTask(tasks, "B").tasks;
  tasks = toggleTask(tasks, tasks[0].id);
  const kept = clearCompleted(tasks);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].title, "B");
});

console.log("localStorage round-trip");
test("saveTasks + loadTasks preserve tasks", () => {
  const storage = fakeStorage();
  const { tasks } = addTask([], "Persist me");
  assert.equal(saveTasks(tasks, storage), true);
  assert.deepEqual(loadTasks(storage), tasks);
});
test("loadTasks returns [] when nothing is stored", () => {
  assert.deepEqual(loadTasks(fakeStorage()), []);
});
test("loadTasks survives corrupt JSON and wrong shapes", () => {
  const storage = fakeStorage();
  storage.setItem(STORAGE_KEY, "{not json");
  assert.deepEqual(loadTasks(storage), []);
  storage.setItem(STORAGE_KEY, JSON.stringify({ nope: true }));
  assert.deepEqual(loadTasks(storage), []);
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify([
      { id: "1", title: "ok", completed: false },
      { id: 2, title: "bad id" },
      null,
      { title: "missing fields" },
    ])
  );
  const loaded = loadTasks(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].title, "ok");
});
test("saveTasks returns false (does not throw) when storage fails", () => {
  const broken = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.equal(saveTasks([], broken), false);
});

console.log(`\nAll ${passed} tests passed.`);
