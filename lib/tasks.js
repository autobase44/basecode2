// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Due dates are plain calendar days, YYYY-MM-DD, so they sort as text.
function normaliseDue(due) {
  const text = String(due || '').trim();
  if (!text) return '';
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = match && new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const real = date && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
  if (!real) throw new Error('Due date must be a real date like 2026-01-31');
  return text;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due: normaliseDue(due), done: false };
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

// Undated tasks sit after dated ones inside their priority.
const dueKey = (task) => task.due || '9999-12-31';

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done)
    || b.priority - a.priority
    || (dueKey(a) < dueKey(b) ? -1 : dueKey(a) > dueKey(b) ? 1 : 0)
    || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary };
