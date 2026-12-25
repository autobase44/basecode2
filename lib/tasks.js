// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** A real calendar day written as YYYY-MM-DD. */
function isDay(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The editable fields of a task, trimmed and checked. */
function validate({ title, priority = 3, owner = '', due = '' }) {
  const clean = { title: String(title || '').trim(), priority: Number(priority), owner: String(owner).trim(), due: String(due).trim() };
  if (!clean.title) throw new Error('A task needs a title');
  if (!Object.hasOwn(PRIORITY_LABELS, clean.priority)) throw new Error('Priority must be 1 to 5');
  if (clean.due && !isDay(clean.due)) throw new Error('The due date must be a real date');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId, ...validate(fields), done: false };
    nextId += 1;
    tasks.push(task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    list: () => tasks.slice(),
    toggle(id) {
      const task = find(id);
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
    update(id, fields) {
      const task = find(id);
      if (!task) return null;
      return Object.assign(task, validate({ ...task, ...fields }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    /** A deleted task that can still be restored. */
    findDeleted: (id) => deleted.get(Number(id)) || null,
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Today as YYYY-MM-DD in the server's time zone. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Open and due before today; a task due today is not overdue yet. */
function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

/** Tasks whose title contains `q` and that belong to `owner`; an empty filter matches everything. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, isOverdue, sortTasks, summary, today };
