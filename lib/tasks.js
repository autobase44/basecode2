// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD, the format due dates are stored in. */
const today = (now = new Date()) => now.toISOString().slice(0, 10);

function cleanFields({ title, priority, owner, due }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const dueDate = String(due || '').trim();
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new Error('Due date must be YYYY-MM-DD');
  return { title: clean, priority: Number(priority), owner: String(owner || '').trim(), due: dueDate };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const task = { id: nextId++, ...cleanFields({ title, priority, owner, due }), done: false };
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
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
    deleted: (id) => deleted.get(Number(id)) || null,
  };
}

function isOverdue(task, day = today()) {
  return !task.done && Boolean(task.due) && task.due < day;
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/**
 * Whether a task's title or owner contains `q` and, when given, its owner is `owner`.
 * Self-contained on purpose: the page embeds its source so the browser filters with the same rule.
 */
function matchesFilter(task, view) {
  const needle = String(view.q || '').trim().toLowerCase();
  return (!view.owner || task.owner === view.owner)
    && (!needle || (task.title + ' ' + task.owner).toLowerCase().includes(needle));
}

const filterTasks = (tasks, view = {}) => tasks.filter((task) => matchesFilter(task, view));

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks, day = today()) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue: tasks.filter((task) => isOverdue(task, day)).length };
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, isOverdue, matchesFilter, owners, sortTasks, summary, today };
