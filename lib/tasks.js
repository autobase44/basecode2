// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };
const DAY_MS = 24 * 60 * 60 * 1000;

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', createdAt }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, done: false, createdAt: Number(createdAt) || Date.now() };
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

/** How many whole days ago the task was opened. */
function daysOpen(task, now = Date.now()) {
  const opened = Number(task.createdAt) || Number(now);
  return Math.max(0, Math.floor((Number(now) - opened) / DAY_MS));
}

/** The day count as it reads on the page: "today", "1 day", "3 days". */
function ageLabel(task, now = Date.now()) {
  const days = daysOpen(task, now);
  if (days === 0) return 'today';
  return days === 1 ? '1 day' : `${days} days`;
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, daysOpen, ageLabel, sortTasks, summary };
