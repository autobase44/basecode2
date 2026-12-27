// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const todayISO = () => new Date().toISOString().slice(0, 10);

/** A due date is a plain day, YYYY-MM-DD, or empty for none. */
function normalizeDue(due) {
  const clean = String(due || '').trim();
  if (!clean) return null;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(clean)
    && new Date(`${clean}T00:00:00Z`).toISOString().slice(0, 10) === clean;
  if (!valid) throw new Error('Due date must be a date like 2026-01-31');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = null }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due: normalizeDue(due), done: false };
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

const byDue = (a, b) => {
  if (a.due === b.due) return 0;
  if (!a.due) return 1;
  if (!b.due) return -1;
  return a.due < b.due ? -1 : 1;
};

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) =>
    Number(a.done) - Number(b.done) || b.priority - a.priority || byDue(a, b) || a.id - b.id);
}

const isOverdue = (task, today = todayISO()) => Boolean(task.due) && !task.done && task.due < today;

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, todayISO };
