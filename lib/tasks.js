// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today as YYYY-MM-DD in the server's time zone. Due dates use the same format, so they compare as text. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The editable fields of a task, cleaned. Throws when one is not valid. */
function clean({ title, priority = 3, owner = '', due = '' }) {
  const fields = { title: String(title || '').trim(), priority: Number(priority), owner: String(owner).trim(), due };
  if (!fields.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[fields.priority]) throw new Error('Priority must be 1 to 5');
  if (due && !isDate(due)) throw new Error('The due date must be a real date, like 2026-01-31');
  return fields;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const removed = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = (fields) => {
    const task = { ...clean(fields), id: nextId, done: false };
    nextId += 1;
    tasks.push(task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    list: () => tasks.slice(),
    toggle(id) {
      const task = find(id);
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
    update(id, fields) {
      const task = find(id);
      return task ? Object.assign(task, clean(fields)) : null;
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      removed.set(task.id, task);
      return task;
    },
    /** A deleted task that can still be restored. */
    removed: (id) => removed.get(Number(id)) || null,
    restore(id) {
      const task = removed.get(Number(id));
      if (!task) return null;
      removed.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** An open task is overdue from the day after its due date. */
function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

/** Tasks whose title contains the search text and, when an owner is given, belong to that owner. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, today, isOverdue, filterTasks };
