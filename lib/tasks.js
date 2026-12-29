// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today as YYYY-MM-DD in the server's time zone. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies the fields people can fill in. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const clean = { title: String(title || '').trim(), priority: Number(priority), owner: String(owner).trim(), due: String(due).trim() };
  if (!clean.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[clean.priority]) throw new Error('Priority must be 1 to 5');
  if (clean.due && !isDate(clean.due)) throw new Error('The due date must be a real date, like 2026-01-31');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((task) => task.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId++, ...cleanFields(fields), done: false };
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
    update(id, { title, owner, priority, due }) {
      const task = find(id);
      if (!task) return null;
      const changes = Object.entries({ title, owner, priority, due }).filter(([, value]) => value !== undefined);
      return Object.assign(task, cleanFields({ ...task, ...Object.fromEntries(changes) }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    /** The deleted task with this id, while it can still be restored. */
    findDeleted: (id) => deleted.get(Number(id)) || null,
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

/** A task is overdue from the day after its due date, until it is done. */
function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner) && task.title.toLowerCase().includes(text));
}

function formatDate(due) {
  return new Date(`${due}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const emptyLast = (a, b) => Number(!a) - Number(!b) || a.localeCompare(b);

const SORTS = {
  priority: { label: 'Priority', compare: () => 0 },
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) },
  owner: { label: 'Owner', compare: (a, b) => emptyLast(a.owner, b.owner) },
};
const DEFAULT_SORT = 'priority';
const isSort = (name) => Object.hasOwn(SORTS, name);

/** Done tasks always go last; ties are settled by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Open, done and overdue counts per owner, A to Z, tasks without an owner last. */
function ownerSummary(tasks, day = today()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort(emptyLast);
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORTS, createStore, filterTasks, formatDate, isOverdue, isSort, ownerSummary, sortTasks, summary, today };
