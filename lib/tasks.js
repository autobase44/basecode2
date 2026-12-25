// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD (UTC), the format due dates use. */
const todayISO = (now = new Date()) => now.toISOString().slice(0, 10);

function checkPriority(priority) {
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  return Number(priority);
}

function checkTitle(title) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  return clean;
}

/** A due date is optional; when given it must be a real YYYY-MM-DD date. */
function checkDue(due) {
  const clean = String(due || '').trim();
  if (!clean) return '';
  const date = new Date(`${clean}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || Number.isNaN(date.getTime()) || todayISO(date) !== clean) {
    throw new Error('Due date must be YYYY-MM-DD');
  }
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const trash = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const task = {
      id: nextId++, title: checkTitle(title), priority: checkPriority(priority),
      owner: String(owner || '').trim(), due: checkDue(due), done: false,
    };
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
    /** Change a task's title, owner, priority or due date; fields left out stay as they are. */
    update(id, changes) {
      const task = find(id);
      if (!task) return null;
      const next = { ...task };
      if ('title' in changes) next.title = checkTitle(changes.title);
      if ('owner' in changes) next.owner = String(changes.owner || '').trim();
      if ('priority' in changes) next.priority = checkPriority(changes.priority);
      if ('due' in changes) next.due = checkDue(changes.due);
      return Object.assign(task, next);
    },
    /** Remove a task but keep it so it can be restored. */
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      trash.set(task.id, task);
      return task;
    },
    /** A removed task that can still be restored. */
    removed: (id) => trash.get(Number(id)) || null,
    /** Bring back a removed task with its original id. */
    restore(id) {
      const task = trash.get(Number(id));
      if (!task) return null;
      trash.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

const isOverdue = (task, today = todayISO()) => !task.done && Boolean(task.due) && task.due < today;

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Tasks matching both the search text (title or owner) and the owner, when given. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = String(q).trim().toLowerCase();
  const who = String(owner).trim().toLowerCase();
  return tasks.filter((task) => (!who || task.owner.toLowerCase() === who)
    && (!needle || task.title.toLowerCase().includes(needle) || task.owner.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, filterTasks, owners, isOverdue, todayISO };
