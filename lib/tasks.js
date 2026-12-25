// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date as YYYY-MM-DD (UTC), the format due dates use. */
const today = () => new Date().toISOString().slice(0, 10);

function cleanFields({ title, priority, owner, due }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const dueDate = String(due || '').trim();
  if (dueDate && !DATE_PATTERN.test(dueDate)) throw new Error('Due date must be YYYY-MM-DD');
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

const isOverdue = (task, date = today()) => !task.done && Boolean(task.due) && task.due < date;

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** Tasks whose title or owner contains `q` (any case) and, when given, whose owner is exactly `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || `${task.title} ${task.owner}`.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks, date = today()) {
  const done = tasks.filter((task) => task.done).length;
  const overdue = tasks.filter((task) => isOverdue(task, date)).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, filterTasks, owners, isOverdue, summary, today };
