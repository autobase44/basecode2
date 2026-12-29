// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const SORTS = {
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) || (a.due < b.due ? -1 : Number(a.due > b.due)) },
  owner: { label: 'Owner', compare: (a, b) => emptyLast(a.owner, b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }) },
  priority: { label: 'Priority', compare: byPriority },
};
const DEFAULT_SORT = 'priority';

function emptyLast(a, b) {
  return Number(!a) - Number(!b);
}

function byPriority(a, b) {
  return b.priority - a.priority;
}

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

/** Open tasks first, in the chosen order; ties go by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || byPriority(a, b) || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORTS, createStore, isSort, sortTasks, summary };
