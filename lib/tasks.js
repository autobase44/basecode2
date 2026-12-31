// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Milliseconds in a day. Timestamps are kept as numbers so no date string is ever parsed.
const DAY_MS = 24 * 60 * 60 * 1000;

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', openedAt = Date.now() }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, openedAt: Number(openedAt), done: false };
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

/** Whole days a task has been open, counting full days only. */
function daysOpen(task, now = Date.now()) {
  const elapsed = Number(now) - Number(task.openedAt);
  return elapsed > 0 ? Math.floor(elapsed / DAY_MS) : 0;
}

/** How long a task has been open, as shown behind it in the list. */
function openAgeLabel(task, now = Date.now()) {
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

module.exports = { PRIORITY_LABELS, DAY_MS, createStore, daysOpen, openAgeLabel, sortTasks, summary };
