// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** Today as YYYY-MM-DD in the server's time zone (set TZ to change it). */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies the fields people can fill in; throws a message they can act on. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const fields = {
    title: String(title || '').trim(), priority: Number(priority), owner: String(owner || '').trim(), due: String(due || '').trim(),
  };
  if (!fields.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[fields.priority]) throw new Error('Priority must be 1 to 5');
  if (fields.due && !isRealDate(fields.due)) throw new Error('The due date must be a real date, like 2025-01-31');
  return fields;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((task) => task.id === Number(id)) || null;
  const add = (input) => {
    const task = { id: nextId, ...cleanFields(input), done: false };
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
    update(id, input) {
      const task = find(id);
      return task && Object.assign(task, cleanFields(input));
    },
    remove(id) {
      const task = find(id);
      if (!task) return null;
      tasks.splice(tasks.indexOf(task), 1);
      deleted.set(task.id, task);
      return task;
    },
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

/** A task is overdue from the day after its due date, until it is done. */
function isOverdue(task, day = today()) {
  return Boolean(task.due) && !task.done && task.due < day;
}

/** Keeps the tasks whose title contains the search text and that belong to the owner; an empty filter keeps all. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };

// Compares two texts, with empty ones after all others.
const emptyLast = (a, b, compare) => Number(!a) - Number(!b) || compare(a, b);

const SORTS = {
  priority: () => 0,
  due: (a, b) => emptyLast(a.due, b.due, (x, y) => (x > y) - (x < y)),
  owner: (a, b) => emptyLast(a.owner, b.owner, (x, y) => x.localeCompare(y)),
};

/** Done tasks always go last; equal tasks fall back to the most urgent, then the oldest. */
function sortTasks(tasks, sort = 'priority') {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || SORTS[sort](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Open, done and overdue counts per owner, A to Z with unowned tasks last. Overdue tasks count as open too. */
function ownerSummary(tasks, day = today()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort((a, b) => emptyLast(a, b, (x, y) => x.localeCompare(y)));
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

module.exports = {
  PRIORITY_LABELS, SORT_LABELS, createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today,
};
