// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** An opened-on date a number of days before now, for the sample tasks. */
const daysAgo = (days) => new Date(Date.now() - days * DAY_MS).toISOString();

/** How many whole days a task has been open. */
function daysOpen(task, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(task.createdAt).getTime()) / DAY_MS));
}

/** The day count in words: "today", "1 day", "3 days". */
function openLabel(days) {
  if (days === 0) return 'today';
  return days === 1 ? '1 day' : `${days} days`;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', createdAt = new Date().toISOString() }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, done: false, createdAt };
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

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, daysAgo, daysOpen, openLabel, createStore, sortTasks, summary };
