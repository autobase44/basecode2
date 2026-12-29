// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD, in the server's timezone. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies what people type in; throws when it can't be saved. */
function cleanFields({ title, priority, owner, due }) {
  const clean = {
    title: String(title || '').trim(),
    priority: Number(priority),
    owner: String(owner || '').trim(),
    due: String(due || '').trim(),
  };
  if (!clean.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[clean.priority]) throw new Error('Priority must be 1 to 5');
  if (clean.due && !isDate(clean.due)) throw new Error('The due date must be a real date, like 2026-01-31');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = ({ title, priority = 3, owner, due }) => {
    const task = { ...cleanFields({ title, priority, owner, due }), id: nextId++, done: false };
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
    /** Changes only the fields given; an invalid change leaves the task as it was. */
    update(id, changes) {
      const task = find(id);
      if (!task) return null;
      return Object.assign(task, cleanFields({ ...task, ...changes }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    /** A deleted task that can still be restored, or null. */
    deleted: (id) => deleted.get(Number(id)) || null,
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

// The orders people can pick; a task without the value goes after those that have it.
const SORTS = {
  priority: { label: 'Priority', compare: () => 0 },
  due: { label: 'Due date', compare: (a, b) => Number(!a.due) - Number(!b.due) || a.due.localeCompare(b.due) },
  owner: {
    label: 'Owner',
    compare: (a, b) => Number(!a.owner) - Number(!b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }),
  },
};

const isSort = (name) => Object.hasOwn(SORTS, name);

/** Open tasks first, then the chosen order; ties go by priority, then oldest first. */
function sortTasks(tasks, sort = 'priority') {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

/** The tasks whose title contains `q` and that belong to `owner`; an empty value matches all. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const words = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(words) && (!owner || task.owner === owner));
}

function formatDate(due) {
  return new Date(`${due}T00:00:00Z`)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Counts per owner, by name with tasks that have no owner last; an overdue task also counts as open. */
function ownerSummary(tasks, day = today()) {
  const byOwner = new Map();
  for (const task of tasks) {
    if (!byOwner.has(task.owner)) byOwner.set(task.owner, { owner: task.owner, open: 0, done: 0, overdue: 0 });
    const counts = byOwner.get(task.owner);
    counts[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, day)) counts.overdue += 1;
  }
  return [...byOwner.values()].sort(SORTS.owner.compare);
}

module.exports = { PRIORITY_LABELS, SORTS, createStore, filterTasks, formatDate, isOverdue, isSort, ownerSummary, sortTasks, summary, today };
