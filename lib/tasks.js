// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The sort choices, in the order the page shows them.
const SORT_LABELS = { due: 'Due date', owner: 'Owner', priority: 'Priority' };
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
    const task = { id: nextId++, title: clean, priority: Number(priority), owner: String(owner).trim(), due, done: false };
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

// Tasks without a value go after the ones that have it.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
  priority: () => 0,
};

const isSort = (value) => Object.hasOwn(SORT_LABELS, value);

/** Done tasks always go last. Ties fall back to the most urgent, then the oldest. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const compare = COMPARE[isSort(sort) ? sort : DEFAULT_SORT];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Counts per owner, by name, with unowned tasks last. Overdue tasks are open ones due before today, so they count as open too. */
function ownerSummary(tasks, now = today()) {
  const owners = new Map();
  for (const task of tasks) {
    const key = task.owner.toLowerCase();
    if (!owners.has(key)) owners.set(key, { owner: task.owner, open: 0, done: 0, overdue: 0 });
    const counts = owners.get(key);
    counts[task.done ? 'done' : 'open'] += 1;
    if (!task.done && task.due && task.due < now) counts.overdue += 1;
  }
  return [...owners.values()].sort((a, b) => COMPARE.owner(a, b));
}

module.exports = { PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, isSort, createStore, sortTasks, summary, ownerSummary };
