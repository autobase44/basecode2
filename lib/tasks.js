// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** The server's current day as YYYY-MM-DD, the format due dates use. */
const today = () => new Date().toLocaleDateString('sv-SE');

function isDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** The editable fields of a task, cleaned; throws when one is not valid. */
function cleanFields({ title, priority = 3, owner, due }) {
  const clean = {
    title: String(title || '').trim(),
    priority: Number(priority),
    owner: String(owner || '').trim(),
    due: String(due || '').trim(),
  };
  if (!clean.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[clean.priority]) throw new Error('Priority must be 1 to 5');
  if (clean.due && !isDate(clean.due)) throw new Error('The due date must be a real date');
  return clean;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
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
    /** Changes the given fields and keeps the others. */
    update(id, changes) {
      const task = find(id);
      return task && Object.assign(task, cleanFields({ ...task, ...changes }));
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

const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

/** Tasks whose title contains the search text and, when given, that belong to the owner. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

/** Compares two texts from low to high, with empty ones last. */
const emptyLast = (a, b) => Number(!a) - Number(!b) || a.localeCompare(b);

const SORTS = {
  priority: { label: 'Priority', compare: () => 0 },
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) },
  owner: { label: 'Owner', compare: (a, b) => emptyLast(a.owner, b.owner) },
};
const isSort = (name) => Object.hasOwn(SORTS, name);

/** Open tasks first, in the chosen order; ties go to the most urgent, then the oldest task. */
function sortTasks(tasks, by = 'priority') {
  const { compare } = SORTS[by];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Open, done and overdue counts per owner, A to Z, with tasks without an owner last. Overdue tasks also count as open. */
function ownerSummary(tasks, day = today()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort(emptyLast);
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

module.exports = { PRIORITY_LABELS, SORTS, createStore, filterTasks, isOverdue, isSort, ownerSummary, sortTasks, summary, today };
