// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Due dates are plain calendar days, written YYYY-MM-DD, so they compare as strings.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Today's calendar day in the server's time zone, as YYYY-MM-DD. */
function today(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function cleanFields({ title, priority = 3, owner = '', dueDate = '' }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const due = String(dueDate || '').trim();
  if (due && (!DATE_PATTERN.test(due) || Number.isNaN(Date.parse(due)))) throw new Error('Due date must be YYYY-MM-DD');
  return { title: clean, priority: Number(priority), owner: String(owner || '').trim(), dueDate: due };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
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
    update(id, fields) {
      const task = find(id);
      if (!task) return null;
      return Object.assign(task, cleanFields({ ...task, ...fields }));
    },
    /** Removes a task but keeps it so `restore` can undo the delete. */
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    deletedTask: (id) => deleted.get(Number(id)) || null,
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.dueDate) && task.dueDate < day;
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** Keeps the tasks whose title or owner contains `q` and, when given, whose owner is `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || `${task.title} ${task.owner}`.toLowerCase().includes(needle)));
}

function owners(tasks) {
  return [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();
}

function summary(tasks, day = today()) {
  const done = tasks.filter((task) => task.done).length;
  const overdue = tasks.filter((task) => isOverdue(task, day)).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue };
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, isOverdue, owners, sortTasks, summary, today };
