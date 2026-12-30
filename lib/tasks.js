// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// The orders people can pick, the first one being the default.
const SORTS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };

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

// Tasks without a value go after the ones that have it.
const blankLast = (a, b, compare) => (a && b ? compare(a, b) : Number(!a) - Number(!b));

const COMPARE = {
  priority: () => 0,
  due: (a, b) => blankLast(a.due, b.due, (x, y) => x.localeCompare(y)),
  owner: (a, b) => blankLast(a.owner.trim(), b.owner.trim(), (x, y) => x.localeCompare(y, 'en', { sensitivity: 'base' })),
};

/** Done tasks always go last; ties fall back to priority, then to the oldest task. */
function sortTasks(tasks, by = 'priority') {
  const compare = COMPARE[by];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Counts per owner, by name with unowned tasks last. Open tasks due before `date` are also overdue. */
function ownerSummary(tasks, date = today()) {
  const owners = new Map();
  tasks.forEach((task) => {
    const owner = task.owner.trim();
    const key = owner.toLowerCase();
    if (!owners.has(key)) owners.set(key, { owner, open: 0, done: 0, overdue: 0 });
    const counts = owners.get(key);
    counts[task.done ? 'done' : 'open'] += 1;
    if (!task.done && task.due && task.due < date) counts.overdue += 1;
  });
  return [...owners.values()].sort(COMPARE.owner);
}

module.exports = { PRIORITY_LABELS, SORTS, createStore, sortTasks, summary, ownerSummary };
