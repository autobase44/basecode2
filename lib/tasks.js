// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Each sort falls back to priority, so equal dates or owners stay in a useful order.
const byPriority = (a, b) => b.priority - a.priority || a.id - b.id;
const emptyLast = (a, b) => Number(!a) - Number(!b);
const SORTS = {
  priority: { label: 'Priority', compare: byPriority },
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) || a.due.localeCompare(b.due) || byPriority(a, b) },
  owner: {
    label: 'Owner',
    compare: (a, b) => emptyLast(a.owner, b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }) || byPriority(a, b),
  },
};
const DEFAULT_SORT = 'priority';
const isSort = (value) => Object.hasOwn(SORTS, value);

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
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

function sortTasks(tasks, sort = DEFAULT_SORT) {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b));
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, SORTS, DEFAULT_SORT, isSort, createStore, sortTasks, summary };
