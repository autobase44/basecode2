// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };
const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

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

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => emptyLast(ownerOf(a), ownerOf(b), (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

const isSort = (sort) => Object.hasOwn(SORT_LABELS, sort);

/** Open tasks first, in the chosen order. Ties go by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const compare = COMPARE[isSort(sort) ? sort : DEFAULT_SORT];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Counts per owner, by name, with tasks without an owner last. Overdue tasks are open too. */
function ownerSummary(tasks, day = today()) {
  const groups = new Map();
  for (const task of tasks) {
    const owner = ownerOf(task);
    const key = owner.toLowerCase();
    if (!groups.has(key)) groups.set(key, { owner, open: 0, done: 0, overdue: 0 });
    const group = groups.get(key);
    group[task.done ? 'done' : 'open'] += 1;
    if (!task.done && task.due && task.due < day) group.overdue += 1;
  }
  return [...groups.values()].sort(COMPARE.owner);
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORT_LABELS, createStore, isSort, ownerSummary, sortTasks, summary };
