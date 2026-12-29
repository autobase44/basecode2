// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const SORTS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const DEFAULT_SORT = 'priority';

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
    if (due && !isDay(due)) throw new Error('Due date must be a real date');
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

const emptyLast = (a, b) => Number(!a) - Number(!b);
const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due) || a.due.localeCompare(b.due),
  owner: (a, b) => emptyLast(a.owner, b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }),
};

/** Done tasks go last. Ties in the chosen order fall back to priority, then to the oldest task. */
function sortTasks(tasks, by = DEFAULT_SORT) {
  const compare = COMPARE[by];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Overdue means still open and due before today. Both days are YYYY-MM-DD. */
const isOverdue = (task, today) => !task.done && Boolean(task.due) && task.due < today;

/** Open, done and overdue counts per owner, A to Z, with unowned tasks (owner '') last. */
function ownerSummary(tasks, today) {
  const groups = new Map();
  for (const task of tasks) {
    const key = task.owner.toLowerCase();
    if (!groups.has(key)) groups.set(key, { owner: task.owner, open: 0, done: 0, overdue: 0 });
    const group = groups.get(key);
    group[task.done ? 'done' : 'open'] += 1;
    if (isOverdue(task, today)) group.overdue += 1;
  }
  return [...groups.values()].sort(COMPARE.owner);
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORTS, createStore, ownerSummary, sortTasks, summary };
