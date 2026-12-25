// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** A calendar date as YYYY-MM-DD in the server's time zone (set TZ to change it). */
function toDateString(date = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The fields a person can set, checked and tidied. */
function cleanFields({ title, priority = 3, owner = '', dueDate = '' }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  if (dueDate && !isRealDate(dueDate)) throw new Error('The due date must be a real date, like 2026-01-31');
  return { title: cleanTitle, priority: Number(priority), owner: String(owner).trim(), dueDate };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = new Map();
  const deleted = new Map();
  const move = (id, from, to) => {
    const task = from.get(Number(id));
    if (!task) return null;
    from.delete(task.id);
    to.set(task.id, task);
    return task;
  };
  const add = (fields) => {
    const task = { ...cleanFields(fields), id: nextId++, done: false };
    tasks.set(task.id, task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    list: () => [...tasks.values()],
    toggle(id) {
      const task = tasks.get(Number(id));
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
    update(id, changes) {
      const task = tasks.get(Number(id));
      if (!task) return null;
      return Object.assign(task, cleanFields({ ...task, ...changes }));
    },
    remove: (id) => move(id, tasks, deleted),
    restore: (id) => move(id, deleted, tasks),
    findDeleted: (id) => deleted.get(Number(id)) || null,
  };
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** Tasks whose title contains `q` and that belong to `owner`; an empty filter matches everything. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

/** A task due today is not overdue yet, and a done task never is. */
function isOverdue(task, today = toDateString()) {
  return !task.done && Boolean(task.dueDate) && task.dueDate < today;
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, isOverdue, sortTasks, summary, toDateString };
