// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** A date as YYYY-MM-DD in the server's timezone, `offset` days from today. */
function dayString(offset = 0) {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const pad = (value) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** The checked, trimmed fields of a task. Throws when one is not valid. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  const day = String(due || '').trim();
  if (day && !isDate(day)) throw new Error('The due date must be a real date, like 2026-01-31');
  return { title: clean, priority: Number(priority), owner: String(owner || '').trim(), due: day };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId, ...cleanFields(fields), done: false };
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
    /** Changes the given fields and keeps the others. */
    update(id, { title, owner, priority, due }) {
      const task = find(id);
      if (!task) return null;
      const given = Object.entries({ title, owner, priority, due }).filter(([, value]) => value !== undefined);
      return Object.assign(task, cleanFields({ ...task, ...Object.fromEntries(given) }));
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

const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };

/** Compares two texts and puts an empty one last. */
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const COMPARE = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x < y ? -1 : Number(x > y))),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y)),
};

/** Done tasks always go last. Tasks that tie on `by` go by priority, then oldest first. */
function sortTasks(tasks, by = 'priority') {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || COMPARE[by](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Open and past its due date. A task due today is not overdue yet. */
function isOverdue(task, today = dayString()) {
  return !task.done && Boolean(task.due) && task.due < today;
}

/** Open, done and overdue counts per owner, by name, with the tasks without an owner last. Overdue tasks are open too. */
function ownerSummary(tasks, today = dayString()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort((a, b) => emptyLast(a, b, (x, y) => x.localeCompare(y)));
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, today)).length };
  });
}

/** The tasks whose title contains `q` and that belong to `owner`. An empty value matches all. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { PRIORITY_LABELS, SORT_LABELS, createStore, dayString, filterTasks, isOverdue, ownerSummary, sortTasks, summary };
