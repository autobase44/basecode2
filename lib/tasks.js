// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** A calendar day as YYYY-MM-DD, in the server's timezone. */
function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Checks and tidies the fields people can fill in. */
function cleanFields({ title, priority = 3, owner = '', due = '' }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
  if (due && !isDate(due)) throw new Error('The due date must be a real date');
  return { title: clean, priority: Number(priority), owner: String(owner).trim(), due };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (fields) => {
    const task = { ...cleanFields(fields), id: nextId, done: false };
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
    /** The deleted task that `restore` would bring back. */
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

const SORTS = {
  priority: { label: 'Priority', compare: () => 0 },
  due: { label: 'Due date', compare: (a, b) => emptyLast(a.due, b.due) || a.due.localeCompare(b.due) },
  owner: {
    label: 'Owner',
    compare: (a, b) => emptyLast(a.owner, b.owner) || a.owner.localeCompare(b.owner, 'en', { sensitivity: 'base' }),
  },
};
const DEFAULT_SORT = 'priority';
const isSort = (name) => Object.hasOwn(SORTS, name);

const emptyLast = (a, b) => Number(!a) - Number(!b);

/** Open tasks first, in the order of `sort`; ties go by priority, then by age. */
function sortTasks(tasks, sort = DEFAULT_SORT) {
  const { compare } = SORTS[sort];
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || compare(a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** A task is overdue from the day after its due date, until it is done. */
function isOverdue(task, day = today()) {
  return Boolean(task.due) && !task.done && task.due < day;
}

/** Counts per owner, by name, with the tasks nobody owns last. Overdue tasks also count as open. */
function ownerSummary(tasks, day = today()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort((a, b) => emptyLast(a, b) || a.localeCompare(b));
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, day)).length };
  });
}

/** Tasks whose title contains `q` and that belong to `owner`; an empty value matches everything. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(text) && (!owner || task.owner === owner));
}

module.exports = { DEFAULT_SORT, PRIORITY_LABELS, SORTS, createStore, filterTasks, isOverdue, isSort, ownerSummary, sortTasks, summary, today };
