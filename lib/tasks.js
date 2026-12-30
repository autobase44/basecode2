// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The ways to sort the list. The first is the default.
const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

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

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, createStore, sortTasks, summary };
