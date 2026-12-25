// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD, the format due dates use. */
const today = (now = new Date()) => now.toISOString().slice(0, 10);

function cleanDue(due) {
  const value = String(due || '').trim();
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || today(date) !== value) {
    throw new Error('Due date must be YYYY-MM-DD');
  }
  return value;
}

function clean({ title, priority = 3, owner = '', due = '' }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  return { title: cleanTitle, priority: Number(priority), owner: String(owner || '').trim(), due: cleanDue(due) };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = (fields) => {
    const task = { id: nextId++, ...clean(fields), done: false };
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
      return Object.assign(task, clean({ ...task, ...fields }));
    },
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

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** An open task whose due date has passed. */
const isOverdue = (task, on = today()) => !task.done && Boolean(task.due) && task.due < on;

/** Tasks whose title or owner contains `q` (any case) and, if given, belong to `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = String(q).trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || `${task.title} ${task.owner}`.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks, on = today()) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue: tasks.filter((task) => isOverdue(task, on)).length };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, filterTasks, owners, today };
