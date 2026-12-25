// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD (server time), the format due dates use. */
const today = () => new Date().toISOString().slice(0, 10);

/** Checks and cleans the editable fields of a task. */
function clean({ title, priority = 3, owner = '', due = '' }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const cleanDue = String(due || '').trim();
  if (cleanDue && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDue)) throw new Error('Due date must be YYYY-MM-DD');
  return { title: cleanTitle, priority: Number(priority), owner: String(owner || '').trim(), due: cleanDue };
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
    get: find,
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
    /** The deleted task with this id, if it can still be restored. */
    deleted: (id) => deleted.get(Number(id)) || null,
    /** Brings back a deleted task with the same id. */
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

const isOverdue = (task, on = today()) => Boolean(!task.done && task.due && task.due < on);

/** Keeps the tasks whose title or owner contains `q` and, if given, whose owner is `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = String(q).trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || task.title.toLowerCase().includes(needle) || task.owner.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, filterTasks, owners, today };
