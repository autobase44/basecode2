// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  return DATE.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Today as YYYY-MM-DD, by the server's clock and time zone. */
function todayDate(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The checked, trimmed fields of a task. Throws when one is invalid. */
function cleanFields({ title, priority = 3, owner, due }) {
  const fields = {
    title: String(title || '').trim(),
    priority: Number(priority),
    owner: String(owner || '').trim(),
    due: String(due || '').trim(),
  };
  if (!fields.title) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[fields.priority]) throw new Error('Priority must be 1 to 5');
  if (fields.due && !isRealDate(fields.due)) throw new Error('The due date must be a real date');
  return fields;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (input) => {
    const task = { id: nextId, ...cleanFields(input), done: false };
    nextId += 1;
    tasks.push(task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    find,
    list: () => tasks.slice(),
    findDeleted: (id) => deleted.get(Number(id)) || null,
    toggle(id) {
      const task = find(id);
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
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
    restore(id) {
      const task = deleted.get(Number(id));
      if (!task) return null;
      deleted.delete(task.id);
      tasks.push(task);
      return task;
    },
  };
}

/** Open and past its due date. A task due today is not overdue yet. */
function isOverdue(task, today = todayDate()) {
  return !task.done && Boolean(task.due) && task.due < today;
}

/** The tasks whose title contains `q` and that belong to `owner`; an empty value matches all. */
function filterTasks(tasks, { q = '', owner = '' }) {
  const words = q.trim().toLowerCase();
  return tasks.filter((task) => task.title.toLowerCase().includes(words) && (!owner || task.owner === owner));
}

const SORT_LABELS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };

// Empty values go last.
const byText = (field) => (a, b) => Number(!a[field]) - Number(!b[field]) || a[field].localeCompare(b[field]);
const COMPARE = { priority: () => 0, due: byText('due'), owner: byText('owner') };

/** Open tasks first, in the chosen order; ties go by priority, then by age. */
function sortTasks(tasks, sort = 'priority') {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || COMPARE[sort](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

/** Open, done and overdue counts per owner, by name; tasks without an owner come last. */
function ownerSummary(tasks, today = todayDate()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].map((owner) => ({ owner })).sort(byText('owner'));
  return owners.map(({ owner }) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, today)).length };
  });
}

module.exports = { PRIORITY_LABELS, SORT_LABELS, createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary, todayDate };
