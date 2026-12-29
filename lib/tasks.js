// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** A date as YYYY-MM-DD in the server's timezone, the format due dates use. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies the fields people can type, or throws a message to show them. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  if (due && !isRealDate(due)) throw new Error('The due date must be a real date, like 2026-01-31');
  return { title: clean, priority: Number(priority), owner: String(owner).trim(), due };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId, ...cleanFields(fields), done: false };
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
    update(id, changes) {
      const task = find(id);
      return task && Object.assign(task, cleanFields({ ...task, ...changes }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    getDeleted: (id) => deleted.get(Number(id)) || null,
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };

// Compares two texts with `compare`, putting empty ones last.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const SORTS = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => x.localeCompare(y)),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

/** Open tasks first, in the chosen order. Ties go to the most urgent, then the oldest task. */
function sortTasks(tasks, sort = 'priority') {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || SORTS[sort](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** A task is overdue from the day after its due date, until it is done. */
function isOverdue(task, day = today()) {
  return Boolean(task.due) && !task.done && task.due < day;
}

/** Open, done and overdue counts per owner, A to Z, with tasks nobody owns last. Overdue tasks are open too. */
function ownerSummary(tasks, day = today()) {
  return [...new Set(tasks.map((task) => task.owner))].map((owner) => {
    const owned = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(owned);
    return { owner, open, done, overdue: owned.filter((task) => isOverdue(task, day)).length };
  }).sort(SORTS.owner);
}

/** Tasks whose title contains the search text and, when an owner is given, belong to them. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { PRIORITY_LABELS, SORT_LABELS, createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today };
