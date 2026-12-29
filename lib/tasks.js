// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Every order keeps done tasks last and falls back to priority, then to the oldest task.
const SORTS = {
  priority: { label: 'Priority', compare: () => 0 },
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) || a.due.localeCompare(b.due) },
  owner: { label: 'Owner', compare: (a, b) => emptyLast(a.owner, b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }) },
};
const DEFAULT_SORT = 'priority';

const isSort = (value) => Object.hasOwn(SORTS, value);
const emptyLast = (a, b) => Number(!a) - Number(!b);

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
    const dueDate = String(due || '').trim();
    if (dueDate && !isDate(dueDate)) throw new Error('Due date must be a real date, like 2027-01-31');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner: String(owner || '').trim(), due: dueDate, done: false };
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
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORTS, createStore, isSort, sortTasks, summary };
