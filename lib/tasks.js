// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The ways to sort the list, with the label people see.
const SORT_LABELS = { due: 'Due date', owner: 'Owner', priority: 'Priority' };
const DEFAULT_SORT = 'priority';

// The status filter. Overdue tasks are open too.
const STATUS_LABELS = { all: 'All', open: 'Open', done: 'Done', overdue: 'Overdue' };
const DEFAULT_STATUS = 'all';

const isStatus = (value) => Object.hasOwn(STATUS_LABELS, value);
const isSort = (value) => Object.hasOwn(SORT_LABELS, value);

/** True for a real calendar date written as YYYY-MM-DD. */
function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    if (due && !isDate(due)) throw new Error('The due date must be a real date');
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

// Tasks without a value go after the ones that have it.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => x.localeCompare(y)),
  owner: (a, b) => emptyLast(a.owner.trim(), b.owner.trim(), (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
  priority: () => 0,
};

/** Open tasks first, then by the chosen sort. Ties go by priority, then oldest first. */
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

/** Open and due before today. A task due today is not overdue yet. */
const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

// Owners that differ only in case or outer spaces are one owner. The prefix keeps an owner called "none" apart from no owner.
const NO_OWNER = 'none';
const ownerKey = (task) => (task.owner.trim() ? `owner:${task.owner.trim().toLowerCase()}` : NO_OWNER);

/** The tasks that match both filters. An empty owner means everyone. */
function filterTasks(tasks, { owner = '', status = DEFAULT_STATUS } = {}, day = today()) {
  const matches = {
    all: () => true,
    open: (task) => !task.done,
    done: (task) => task.done,
    overdue: (task) => isOverdue(task, day),
  }[status];
  return tasks.filter((task) => (!owner || ownerKey(task) === owner) && matches(task));
}

/** Open, done and overdue counts per owner, by name, with "No owner" last. */
function ownerSummary(tasks, day = today()) {
  const owners = new Map();
  for (const task of tasks) {
    const key = ownerKey(task);
    if (!owners.has(key)) owners.set(key, { key, name: task.owner.trim() || 'No owner', open: 0, done: 0, overdue: 0 });
    const counts = owners.get(key);
    counts[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, day)) counts.overdue += 1;
  }
  return [...owners.values()].sort((a, b) => Number(a.key === NO_OWNER) - Number(b.key === NO_OWNER) || a.name.localeCompare(b.name, 'en'));
}

module.exports = {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, DEFAULT_STATUS, isSort, isStatus,
  createStore, sortTasks, summary, isOverdue, filterTasks, ownerSummary,
};
