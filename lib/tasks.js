// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today's date as YYYY-MM-DD in the server's local time zone. */
const today = (date = new Date()) => date.toLocaleDateString('en-CA');

function cleanTitle(title) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  return clean;
}

function cleanPriority(priority) {
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  return Number(priority);
}

/** A due date is optional; when given it must be a real YYYY-MM-DD date. */
function cleanDue(due) {
  const clean = String(due || '').trim();
  if (!clean) return '';
  const parsed = new Date(`${clean}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== clean) {
    throw new Error('Due date must be YYYY-MM-DD');
  }
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id));
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const task = {
      id: nextId, title: cleanTitle(title), priority: cleanPriority(priority),
      owner: String(owner || '').trim(), due: cleanDue(due), done: false,
    };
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
    /** Validates every field first, so a bad value leaves the task unchanged. */
    update(id, { title, owner, priority, due }) {
      const task = find(id);
      if (!task) return null;
      const changes = {
        title: cleanTitle(title), owner: String(owner || '').trim(),
        priority: cleanPriority(priority), due: cleanDue(due),
      };
      return Object.assign(task, changes);
    },
    /** Removes a task but keeps it so `restore` can undo the delete. */
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
    deleted: (id) => deleted.get(Number(id)) || null,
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

const isOverdue = (task, now = today()) => !task.done && Boolean(task.due) && task.due < now;

/** Keeps tasks whose title or owner contains `q` (any case) and, when given, whose owner is `owner`. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const needle = String(q).trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!needle || `${task.title} ${task.owner}`.toLowerCase().includes(needle)));
}

const owners = (tasks) => [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();

function summary(tasks, now = today()) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done, overdue: tasks.filter((task) => isOverdue(task, now)).length };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, filterTasks, owners, today };
