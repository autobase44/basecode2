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

/** Today as YYYY-MM-DD, in UTC like the sample due dates. */
const today = () => new Date().toISOString().slice(0, 10);

/** An open task is overdue from the day after its due date. */
const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

/**
 * Open, done and overdue counts per owner, A to Z, with tasks without an owner last.
 * Overdue tasks are also open. Names that differ only in case or outer spaces are one owner.
 */
function ownerSummary(tasks, day = today()) {
  const groups = new Map();
  for (const task of tasks) {
    const key = ownerOf(task).toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(task);
  }
  return [...groups.values()].sort(([a], [b]) => COMPARE.owner(a, b)).map((own) => {
    const { open, done } = summary(own);
    return { owner: ownerOf(own[0]), open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORT_LABELS, createStore, isSort, ownerSummary, sortTasks, summary };
