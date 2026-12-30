// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The orders people can pick for the list. The first one is the default.
const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

function isDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    if (due && !isDate(due)) throw new Error('Due date must be a real date, like 2027-01-31');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner: String(owner || '').trim(), due, done: false };
    tasks.push(task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    list: () => tasks.slice(),
    toggle(id) {
      const task = tasks.find((entry) => entry.id === Number(id));
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
  };
}

// Tasks without a value come after the ones that have it.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

const isSort = (value) => Object.hasOwn(SORT_LABELS, value);

/** Done tasks always go last, and ties fall back to priority. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const compare = COMPARE[isSort(sort) ? sort : DEFAULT_SORT];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Today as YYYY-MM-DD, in UTC. */
const today = () => new Date().toISOString().slice(0, 10);

const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

// The owner filter's value for tasks without an owner.
const NO_OWNER = '(none)';
const ownerKey = (owner) => owner.toLowerCase() || NO_OWNER;

/** One row per owner, by name in any letter case, with unowned tasks last. Overdue tasks are open too. */
function ownerSummary(tasks, day = today()) {
  const rows = new Map();
  for (const task of tasks) {
    const key = ownerKey(task.owner);
    if (!rows.has(key)) rows.set(key, { key, owner: task.owner, open: 0, done: 0, overdue: 0 });
    const counts = rows.get(key);
    counts[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, day)) counts.overdue += 1;
  }
  return [...rows.values()].sort(COMPARE.owner);
}

/** Keeps only the filter values that exist, so a stale link shows everything instead of nothing. */
function cleanFilter(tasks, { owner, priority }) {
  const filter = {};
  const key = String(owner || '').toLowerCase();
  if (tasks.some((task) => ownerKey(task.owner) === key)) filter.owner = key;
  if (Object.hasOwn(PRIORITY_LABELS, String(priority))) filter.priority = String(priority);
  return filter;
}

function filterTasks(tasks, { owner, priority } = {}) {
  return tasks.filter((task) => (!owner || ownerKey(task.owner) === owner) && (!priority || task.priority === Number(priority)));
}

module.exports = {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, cleanFilter, createStore, filterTasks, isSort, ownerSummary, sortTasks, summary,
};
