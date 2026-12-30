// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The ways to sort the list, in the order the page shows them. The first is the default.
const SORTS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

// The status filters, in the order the page shows them. The first is the default.
const STATUSES = { all: 'All', open: 'Open', done: 'Done', overdue: 'Overdue' };
// The owner filter's value for tasks without an owner.
const NO_OWNER = '-';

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

// Tasks without the value go after those that have it.
const blanksLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);
const COMPARE = {
  priority: () => 0,
  due: (a, b) => blanksLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => blanksLast(a.owner.trim(), b.owner.trim(), (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

/** Done tasks always go last; ties fall back to priority, then the oldest task. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const compare = COMPARE[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

/** Today as YYYY-MM-DD, in UTC. */
const today = () => new Date().toISOString().slice(0, 10);

const isOverdue = (task, day) => !task.done && Boolean(task.due) && task.due < day;

/** The same person whatever the case or spaces: "dana " and "Dana" share a key. */
const ownerKey = (task) => task.owner.trim().toLowerCase() || NO_OWNER;

/** An empty owner means everyone. */
function filterTasks(tasks, { owner = '', status = 'all' } = {}, day = today()) {
  const matches = {
    all: () => true,
    open: (task) => !task.done,
    done: (task) => task.done,
    overdue: (task) => isOverdue(task, day),
  }[status];
  return tasks.filter((task) => (!owner || ownerKey(task) === owner) && matches(task));
}

/** Counts per owner, A to Z with unowned tasks last. Overdue tasks are also counted as open. */
function ownerSummary(tasks, day = today()) {
  const owners = new Map();
  for (const task of sortTasks(tasks, 'owner')) {
    const key = ownerKey(task);
    if (!owners.has(key)) owners.set(key, { key, name: key === NO_OWNER ? 'No owner' : task.owner.trim(), open: 0, done: 0, overdue: 0 });
    const counts = owners.get(key);
    counts[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, day)) counts.overdue += 1;
  }
  return [...owners.values()].sort((a, b) => Number(a.key === NO_OWNER) - Number(b.key === NO_OWNER) || a.key.localeCompare(b.key, 'en'));
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = {
  PRIORITY_LABELS, SORTS, DEFAULT_SORT, STATUSES, createStore, sortTasks, filterTasks, ownerSummary, summary,
};
