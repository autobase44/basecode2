// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD (UTC), the format due dates use. */
const todayISO = (now = new Date()) => now.toISOString().slice(0, 10);

function clean({ title, priority = 3, owner = '', due = '' }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const cleanDue = String(due || '').trim();
  if (cleanDue && (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDue) || Number.isNaN(Date.parse(cleanDue)))) {
    throw new Error('Due date must be YYYY-MM-DD');
  }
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
    get: (id) => find(id) || null,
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
    /** Removes a task but keeps it so `restore` can undo the delete. */
    remove(id) {
      const index = tasks.findIndex((entry) => entry.id === Number(id));
      if (index === -1) return null;
      const [task] = tasks.splice(index, 1);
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

const isOverdue = (task, today = todayISO()) => !task.done && Boolean(task.due) && task.due < today;

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** Tasks whose title contains `q` (any case) and, when given, whose owner is `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((task) => (!needle || task.title.toLowerCase().includes(needle)) && (!owner || task.owner === owner));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, filterTasks, owners, summary, isOverdue, todayISO };
