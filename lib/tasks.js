// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today as YYYY-MM-DD in the server's time zone, the format due dates are stored in. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The editable fields of a task, cleaned up. Throws when one of them is not valid. */
function validate({ title, priority = 3, owner, due }) {
  const fields = {
    title: String(title || '').trim(),
    priority: Number(priority),
    owner: String(owner || '').trim(),
    due: String(due || '').trim(),
  };
  if (!fields.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[fields.priority]) throw new Error('Priority must be 1 to 5');
  if (fields.due && !isDate(fields.due)) throw new Error('Due date must be a real date, like 2026-01-31');
  return fields;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = (input) => {
    const task = { id: nextId, ...validate(input), done: false };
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
    /** Changes the given fields and keeps the others. */
    update(id, changes) {
      const task = find(id);
      if (!task) return null;
      return Object.assign(task, validate({ ...task, ...changes }));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    /** A deleted task that can still be restored. */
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

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** A task is overdue from the day after its due date, until it is done. */
function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

/** The tasks whose title contains `q` and that belong to `owner`; an empty value matches every task. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, isOverdue, sortTasks, summary, today };
