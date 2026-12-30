// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };
const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';
const STATUS_LABELS = { all: 'All', open: 'Open', done: 'Done', overdue: 'Overdue' };
const DEFAULT_STATUS = 'all';

/** A real calendar day written as YYYY-MM-DD. */
function isDay(text) {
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
    if (due && !isDay(due)) throw new Error('The due date must be a real date, like 2027-01-31');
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

// Tasks without a value go after those that have one.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);
const ownerOf = (task) => String(task.owner || '').trim();
const compareOwners = (a, b) => emptyLast(a, b, (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' }));
const sameOwner = (a, b) => a.toLowerCase() === b.toLowerCase();

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => compareOwners(ownerOf(a), ownerOf(b)),
};

const isSort = (sort) => Object.hasOwn(SORT_LABELS, sort);

/** Open tasks first, in the chosen order. Ties go by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const compare = COMPARE[isSort(sort) ? sort : DEFAULT_SORT];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

const today = () => new Date().toISOString().slice(0, 10);

/** Still open and due before today (UTC). */
const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

const MATCHES = {
  all: () => true,
  open: (task) => !task.done,
  done: (task) => task.done,
  overdue: isOverdue,
};

const isStatus = (status) => Object.hasOwn(STATUS_LABELS, status);

/** Every owner once, in order. '' stands for tasks without an owner and comes last. */
function listOwners(tasks) {
  const owners = [];
  tasks.map(ownerOf).forEach((owner) => {
    if (!owners.some((known) => sameOwner(known, owner))) owners.push(owner);
  });
  return owners.sort(compareOwners);
}

/** The owner as the list spells it, or undefined when no task has that owner. */
const findOwner = (tasks, name) => listOwners(tasks).find((owner) => sameOwner(owner, String(name).trim()));

/** Leaving `owner` undefined keeps every owner; '' keeps the tasks without one. */
function filterTasks(tasks, { owner, status = DEFAULT_STATUS } = {}, day = today()) {
  return tasks.filter((task) => (owner === undefined || sameOwner(ownerOf(task), owner)) && MATCHES[status](task, day));
}

/** Counts per owner. An overdue task is also counted as open. */
function ownerSummary(tasks, day = today()) {
  return listOwners(tasks).map((owner) => {
    const count = (status) => filterTasks(tasks, { owner, status }, day).length;
    return { owner, open: count('open'), done: count('done'), overdue: count('overdue') };
  });
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = {
  DEFAULT_SORT, DEFAULT_STATUS, PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS,
  createStore, filterTasks, findOwner, isSort, isStatus, listOwners, ownerSummary, sortTasks, summary,
};
