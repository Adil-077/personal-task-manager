/*
 * DOM integration tests — no framework, no dependencies, no browser needed.
 *
 * A tiny fake DOM stands in for the browser. The document is built by
 * parsing the real index.html, so a mismatch between the HTML ids/classes
 * and what js/app.js looks up will fail here. js/app.js is then loaded for
 * real and driven with simulated submit/click/keydown events.
 *
 * Run:  node tests/dom.test.js
 */
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const HTML = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const APP_PATH = require.resolve("../js/app.js");

/* ---------------- Minimal fake DOM ---------------- */

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this._listeners = {};
    this._text = "";
    this.className = "";
    this.id = "";
    this.type = "";
    this.value = "";
    this.hidden = false;
  }

  get classList() {
    const self = this;
    const classes = () => self.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => classes().includes(c),
      toggle: (c, force) => {
        const set = new Set(classes());
        if (force === undefined ? !set.has(c) : force) set.add(c);
        else set.delete(c);
        self.className = [...set].join(" ");
      },
    };
  }

  get textContent() {
    if (this.children.length) return this.children.map((c) => c.textContent).join("");
    return this._text;
  }
  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }

  appendChild(node) {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }
  append(...nodes) {
    nodes.forEach((n) => this.appendChild(n));
  }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  getAttribute(name) {
    return name in this.attributes ? this.attributes[name] : null;
  }

  addEventListener(type, fn) {
    (this._listeners[type] ||= []).push(fn);
  }
  dispatch(type, event = {}) {
    const ev = { preventDefault() {}, ...event };
    (this._listeners[type] || []).forEach((fn) => fn(ev));
  }
  focus() {}
  select() {}
}

function walk(el, fn) {
  fn(el);
  el.children.forEach((c) => walk(c, fn));
}
function findAll(root, pred) {
  const out = [];
  walk(root, (el) => {
    if (pred(el)) out.push(el);
  });
  return out;
}

/** Build a fake document whose elements come from the real index.html. */
function buildDocument() {
  const root = new FakeElement("body");
  const tagRe = /<(\w+)((?:\s[^>]*)?)>/g;
  let m;
  while ((m = tagRe.exec(HTML)) !== null) {
    const [, tag, attrs] = m;
    const el = new FakeElement(tag);
    const id = attrs.match(/\bid="([^"]+)"/);
    if (id) el.id = id[1];
    const cls = attrs.match(/\bclass="([^"]+)"/);
    if (cls) el.className = cls[1];
    const filter = attrs.match(/\bdata-filter="([^"]+)"/);
    if (filter) el.dataset.filter = filter[1];
    if (/\bhidden(\s|>)/.test(attrs + ">")) el.hidden = true;
    root.appendChild(el);
  }

  const doc = {
    root,
    _listeners: {},
    createElement: (tag) => new FakeElement(tag),
    getElementById(id) {
      return findAll(root, (el) => el.id === id)[0] || null;
    },
    querySelectorAll(sel) {
      if (sel.startsWith(".")) {
        const cls = sel.slice(1);
        return findAll(root, (el) => el.classList.contains(cls));
      }
      throw new Error("fake DOM only supports class selectors: " + sel);
    },
    addEventListener(type, fn) {
      (this._listeners[type] ||= []).push(fn);
    },
    dispatch(type) {
      (this._listeners[type] || []).forEach((fn) => fn({}));
    },
  };
  return doc;
}

/* ---------------- Boot the real app against the fake DOM ---------------- */

const store = new Map();
const fakeLocalStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};

function boot(doc) {
  global.window = { localStorage: fakeLocalStorage };
  global.document = doc;
  global.requestAnimationFrame = (cb) => cb();
  delete require.cache[APP_PATH];
  require(APP_PATH);
  doc.dispatch("DOMContentLoaded");
}

const doc = buildDocument();
boot(doc);

const $ = (id) => doc.getElementById(id);
const list = $("task-list");
const rowTitle = (row) => findAll(row, (e) => e.classList.contains("task-title"))[0];
const rowButton = (row, label) =>
  findAll(row, (e) => e.tagName === "BUTTON" && e.textContent === label)[0];

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log("  ✓ " + name);
}

console.log("DOM integration (elements parsed from index.html)");

test("starts empty: empty state shown, progress hidden", () => {
  assert.equal(list.children.length, 0);
  assert.equal($("empty-state").hidden, false);
  assert.equal($("progress-wrap").hidden, true);
  assert.equal($("count-all").textContent, "0");
});

test("submitting the form adds a task and persists it", () => {
  $("task-input").value = "  Buy milk  ";
  $("add-form").dispatch("submit");
  assert.equal(list.children.length, 1);
  assert.equal(rowTitle(list.children[0]).textContent, "Buy milk");
  assert.equal($("task-input").value, "");
  const saved = JSON.parse(store.get("personal-task-manager-tasks-v1"));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].title, "Buy milk");
  assert.equal($("empty-state").hidden, true);
  assert.equal($("progress-wrap").hidden, false);
});

test("empty submission shows an error and adds nothing", () => {
  $("task-input").value = "   ";
  $("add-form").dispatch("submit");
  assert.equal(list.children.length, 1);
  assert.equal($("form-error").hidden, false);
  assert.match($("form-error").textContent, /enter a task/i);
});

test("task titles are inserted as text, never parsed as HTML", () => {
  $("task-input").value = "<img src=x onerror=alert(1)>";
  $("add-form").dispatch("submit");
  const titles = findAll(list, (e) => e.classList.contains("task-title")).map(
    (e) => e.textContent
  );
  assert.ok(titles.includes("<img src=x onerror=alert(1)>"));
  assert.equal(findAll(list, (e) => e.tagName === "IMG").length, 0);
});

test("checkbox toggles completion, styling and counts", () => {
  const row = list.children[0];
  const checkbox = findAll(row, (e) => e.classList.contains("checkbox"))[0];
  checkbox.dispatch("click");
  assert.ok(list.children[0].classList.contains("is-completed"));
  // render() rebuilt the row, so re-query the fresh checkbox node
  const freshCheckbox = findAll(list.children[0], (e) =>
    e.classList.contains("checkbox")
  )[0];
  assert.equal(freshCheckbox.getAttribute("aria-checked"), "true");
  assert.equal($("count-completed").textContent, "1");
  assert.equal($("count-active").textContent, "1");
  assert.equal($("progress-label").textContent, "50% complete");
  assert.equal($("clear-completed").hidden, false);
});

test("filters show only matching tasks and update aria-pressed", () => {
  const byFilter = (f) =>
    doc.querySelectorAll(".filter-btn").find((b) => b.dataset.filter === f);
  byFilter("completed").dispatch("click");
  assert.equal(list.children.length, 1);
  assert.equal(byFilter("completed").getAttribute("aria-pressed"), "true");
  byFilter("active").dispatch("click");
  assert.equal(list.children.length, 1);
  assert.equal(rowTitle(list.children[0]).textContent, "<img src=x onerror=alert(1)>");
  byFilter("completed").dispatch("click");
  // toggling a completed task under the Completed filter un-completes it,
  // so it disappears from this view
  const row = list.children[0];
  findAll(row, (e) => e.classList.contains("checkbox"))[0].dispatch("click");
  assert.equal(list.children.length, 0);
  assert.equal($("empty-title").textContent, "Nothing completed yet");
  // now both tasks are active; complete the first one again from Active view
  byFilter("active").dispatch("click");
  assert.equal(list.children.length, 2);
  findAll(list.children[0], (e) => e.classList.contains("checkbox"))[0].dispatch("click");
  assert.equal(list.children.length, 1);
  byFilter("all").dispatch("click");
  assert.equal(list.children.length, 2);
});

test("Edit button opens inline editor; Enter saves", () => {
  rowButton(list.children[0], "Edit").dispatch("click");
  const editInput = findAll(list, (e) => e.classList.contains("edit-input"))[0];
  assert.ok(editInput, "expected an edit input");
  assert.equal(editInput.value, "Buy milk");
  editInput.value = "Buy oat milk";
  editInput.dispatch("keydown", { key: "Enter" });
  assert.equal(rowTitle(list.children[0]).textContent, "Buy oat milk");
});

test("Escape cancels an edit without changes", () => {
  rowButton(list.children[0], "Edit").dispatch("click");
  const editInput = findAll(list, (e) => e.classList.contains("edit-input"))[0];
  editInput.value = "discarded";
  editInput.dispatch("keydown", { key: "Escape" });
  assert.equal(rowTitle(list.children[0]).textContent, "Buy oat milk");
});

test("saving an empty edit shows an error and keeps editing", () => {
  rowButton(list.children[0], "Edit").dispatch("click");
  const editInput = findAll(list, (e) => e.classList.contains("edit-input"))[0];
  editInput.value = "   ";
  editInput.dispatch("keydown", { key: "Enter" });
  assert.ok(findAll(list, (e) => e.classList.contains("edit-input"))[0]);
  assert.equal(findAll(list, (e) => e.classList.contains("edit-error"))[0].hidden, false);
  editInput.dispatch("keydown", { key: "Escape" });
});

test("Delete removes the task; Clear completed removes the rest", () => {
  rowButton(list.children[1], "Delete").dispatch("click");
  assert.equal(list.children.length, 1);
  $("clear-completed").dispatch("click");
  assert.equal(list.children.length, 0);
  assert.equal($("count-all").textContent, "0");
  assert.equal($("clear-completed").hidden, true);
});

test("tasks survive a reload (fresh DOM, same localStorage)", () => {
  // seed storage as a previous session would have left it
  $("task-input").value = "Persisted task";
  $("add-form").dispatch("submit");
  assert.equal(list.children.length, 1);

  const doc2 = buildDocument(); // brand-new document, like a page reload
  boot(doc2);
  const list2 = doc2.getElementById("task-list");
  assert.equal(list2.children.length, 1);
  const title = findAll(list2, (e) => e.classList.contains("task-title"))[0];
  assert.equal(title.textContent, "Persisted task");
});

console.log(`\nAll ${passed} DOM tests passed.`);
