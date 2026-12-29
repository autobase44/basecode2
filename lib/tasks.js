// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

const STATUS_LABELS = { all: 'All', open: 'Open', done: 'Done', overdue: 'Overdue' };

/** True for a real calendar day written as YYYY-MM-DD. */
function isDay(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    if (due && !isDay(due)) throw new Error('The due date must be a real date');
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

// Tasks without the value go after the ones that have it.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => x.localeCompare(y)),
  owner: (a, b) => emptyLast(a.owner.trim(), b.owner.trim(), (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

/** Done tasks always go last, and ties fall back to priority. */
function sortTasks(tasks, by = DEFAULT_SORT) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || COMPARE[by](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Today as YYYY-MM-DD, in UTC. */
const today = () => new Date().toISOString().slice(0, 10);

/** Open and due before today. A task due today still has the day left. */
const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

// The owner filter's value: '' is everyone. The prefix keeps an owner called "none" apart from no owner.
const NO_OWNER = 'none';
const ownerValue = (task) => (task.owner.trim() ? `owner:${task.owner.trim().toLowerCase()}` : NO_OWNER);

/** Tasks matching both filters. */
function filterTasks(tasks, { owner = '', status = 'all' } = {}, day = today()) {
  const matches = {
    all: () => true, open: (task) => !task.done, done: (task) => task.done, overdue: (task) => isOverdue(task, day),
  }[status];
  return tasks.filter((task) => (!owner || ownerValue(task) === owner) && matches(task));
}

/** Counts per owner, by name, with the tasks nobody owns last. Overdue tasks count as open too. */
function ownerSummary(tasks, day = today()) {
  const owners = new Map();
  for (const task of sortTasks(tasks, 'owner')) {
    const value = ownerValue(task);
    if (!owners.has(value)) owners.set(value, { value, name: task.owner.trim() || 'No owner', open: 0, done: 0, overdue: 0 });
    const counts = owners.get(value);
    counts[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, day)) counts.overdue += 1;
  }
  return [...owners.values()].sort((a, b) => Number(a.value === NO_OWNER) - Number(b.value === NO_OWNER)
    || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

module.exports = {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, createStore, sortTasks, summary, isOverdue, filterTasks, ownerSummary,
};
