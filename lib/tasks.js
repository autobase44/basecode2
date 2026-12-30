// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The ways to sort the list. The first is the default.
const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

const STATUS_LABELS = { all: 'All', open: 'Open', done: 'Done', overdue: 'Overdue' };

function isDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    if (due && !isDate(due)) throw new Error('The due date must be a real date, like 2027-01-31');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due, done: false };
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

// Tasks without a value go after the ones that have one.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => x.localeCompare(y)),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

/** Open tasks first, then by the chosen sort. Ties go by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done)
    || COMPARE[sort](a, b) || b.priority - a.priority || a.id - b.id);
}

/** Owners whose names differ only in case or outer spaces are the same person. '' is no owner. */
const ownerKey = (owner) => String(owner || '').trim().toLowerCase();

/** Dates are compared as UTC days. A task due today is not overdue yet. */
const todayUtc = () => new Date().toISOString().slice(0, 10);
const isOverdue = (task, today = todayUtc()) => !task.done && Boolean(task.due) && task.due < today;

/** Leave out `owner` (an ownerKey) or `status` to not filter by it. */
function filterTasks(tasks, { owner, status = 'all' } = {}, today = todayUtc()) {
  const matches = {
    all: () => true,
    open: (task) => !task.done,
    done: (task) => task.done,
    overdue: (task) => isOverdue(task, today),
  }[status];
  return tasks.filter((task) => (owner === undefined || ownerKey(task.owner) === owner) && matches(task));
}

/** Open, done and overdue counts per owner, A to Z with unowned tasks last. Overdue tasks are open too. */
function ownerSummary(tasks, today = todayUtc()) {
  const rows = new Map();
  for (const task of tasks) {
    const key = ownerKey(task.owner);
    if (!rows.has(key)) rows.set(key, { key, owner: String(task.owner || '').trim(), open: 0, done: 0, overdue: 0 });
    const row = rows.get(key);
    row[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, today)) row.overdue += 1;
  }
  return [...rows.values()].sort((a, b) => emptyLast(a.key, b.key, (x, y) => x.localeCompare(y, 'en')));
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, createStore, sortTasks, filterTasks, ownerSummary, summary,
};
