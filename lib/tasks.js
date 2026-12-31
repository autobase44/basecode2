// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };
const DUE_DATE = /^\d{4}-\d{2}-\d{2}$/;

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const cleanDue = String(due || '').trim();
    if (cleanDue && !DUE_DATE.test(cleanDue)) throw new Error('Due date must be a date');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due: cleanDue || null, done: false };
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

/** Today as YYYY-MM-DD in the server's local time. */
function today(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** An open task whose due date has passed. */
function isOverdue(task, date = today()) {
  return Boolean(task.due) && !task.done && task.due < date;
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

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, today, isOverdue };
