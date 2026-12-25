// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Today's date as YYYY-MM-DD, the same shape as a due date.
const today = () => new Date().toISOString().slice(0, 10);

function checkFields({ title, priority, due }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw new Error('Due date must look like 2026-12-31');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = checkFields({ title, priority, due });
    const task = { id: nextId++, title: clean, priority: Number(priority), owner: String(owner).trim(), due: due || '', done: false };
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
    update(id, { title, owner = '', priority, due = '' }) {
      const task = find(id);
      if (!task) return null;
      const clean = checkFields({ title, priority, due });
      return Object.assign(task, { title: clean, owner: String(owner).trim(), priority: Number(priority), due: due || '' });
    },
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

const isOverdue = (task, now = today()) => !task.done && Boolean(task.due) && task.due < now;

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

// Search matches the title or owner, case-insensitively; owner must match exactly when chosen.
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || `${task.title} ${task.owner}`.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks, now = today()) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue: tasks.filter((task) => isOverdue(task, now)).length };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, filterTasks, owners, isOverdue, summary, today };
