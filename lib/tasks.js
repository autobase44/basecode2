// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies the fields people can set. `due` is YYYY-MM-DD, or '' for none. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const fields = {
    title: String(title || '').trim(),
    priority: Number(priority),
    owner: String(owner || '').trim(),
    due: String(due || '').trim(),
  };
  if (!fields.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[fields.priority]) throw new Error('Priority must be 1 to 5');
  if (fields.due && !isDate(fields.due)) throw new Error('The due date must be a real date');
  return fields;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((task) => task.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId++, ...cleanFields(fields), done: false };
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
    /** Changes the given fields and keeps the rest. Throws, changing nothing, when one is invalid. */
    update(id, fields) {
      const task = find(id);
      return task && Object.assign(task, cleanFields({ ...task, ...fields }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    getDeleted: (id) => deleted.get(Number(id)) || null,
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

/** Tasks whose title contains `q` and, when `owner` is set, that belong to that owner. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(needle) && (!owner || task.owner === owner));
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

/** An open task is overdue from the day after its due date. */
function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

function formatDue(due) {
  return new Date(`${due}T00:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, filterTasks, summary, isOverdue, formatDue };
