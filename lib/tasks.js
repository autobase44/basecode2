// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const byPriority = (a, b) => b.priority - a.priority || a.id - b.id;
// Tasks without a value go after the ones that have it.
const byText = (field) => (a, b) => Number(!a[field]) - Number(!b[field]) || a[field].localeCompare(b[field], 'en') || byPriority(a, b);

const SORTS = {
  priority: { label: 'Priority', compare: byPriority },
  due: { label: 'Due date', compare: byText('due') },
  owner: { label: 'Owner', compare: byText('owner') },
};

const isSort = (value) => Object.hasOwn(SORTS, value);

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
    if (due && !isDate(due)) throw new Error('The due date must be a real date');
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

/** Open tasks first, each group in the chosen order. */
function sortTasks(tasks, sort = 'priority') {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b));
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Open and due before today. Overdue tasks also count as open. */
const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

const STATUSES = {
  all: { label: 'All', matches: () => true },
  open: { label: 'Open', matches: (task) => !task.done },
  done: { label: 'Done', matches: (task) => task.done },
  overdue: { label: 'Overdue', matches: isOverdue },
};

const isStatus = (value) => Object.hasOwn(STATUSES, value);

const ownersOf = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));

/** An empty owner means everyone. */
function filterTasks(tasks, { owner = '', status = 'all' } = {}, day = today()) {
  return tasks.filter((task) => (!owner || task.owner === owner) && STATUSES[status].matches(task, day));
}

/** Counts per owner by name, with the tasks nobody owns last. */
function ownerSummary(tasks, day = today()) {
  const owners = ownersOf(tasks);
  if (tasks.some((task) => !task.owner)) owners.push('');
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

module.exports = { PRIORITY_LABELS, SORTS, STATUSES, createStore, filterTasks, isSort, isStatus, ownerSummary, ownersOf, sortTasks, summary };
