// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };
const SORTS = { priority: 'Priority', due: 'Due date', owner: 'Owner' };
const STATUSES = { open: 'Open', done: 'Done', overdue: 'Overdue' };
// The owner filter's value for tasks without an owner.
const NO_OWNER = '-';

function isDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    if (due && !isDate(due)) throw new Error('The due date must be a real date, like 2027-01-31');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner: String(owner).trim(), due, done: false };
    tasks.push(task);
    return task;
  };
  seed.forEach((task) => Object.assign(add(task), { done: Boolean(task.done) }));
  return {
    add,
    list: () => tasks.slice(),
    toggle(id) {
      const task = tasks.find((entry) => entry.id === Number(id));
      if (!task) return null;
      task.done = !task.done;
      return task;
    },
  };
}

// Tasks without a value go last.
const byText = (key) => (a, b) => Number(!a[key]) - Number(!b[key]) || a[key].localeCompare(b[key]);
const COMPARE = { priority: () => 0, due: byText('due'), owner: byText('owner') };

/** Done tasks always go last; equal tasks fall back to priority, then age. */
function sortTasks(tasks, sort = 'priority') {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || COMPARE[sort](a, b) || b.priority - a.priority || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Open tasks whose due date has passed. A task due today is not overdue. */
const isOverdue = (task, date = today()) => !task.done && Boolean(task.due) && task.due < date;

function filterTasks(tasks, { owner = '', status = '' } = {}, date = today()) {
  const matches = { open: (task) => !task.done, done: (task) => task.done, overdue: (task) => isOverdue(task, date) };
  return tasks.filter((task) => (!owner || (task.owner || NO_OWNER) === owner) && (!status || matches[status](task)));
}

/** Counts per owner, by name, with ownerless tasks last. Overdue tasks also count as open. */
function ownerSummary(tasks, date = today()) {
  const owners = [...new Set(tasks.map((task) => task.owner))].sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b));
  return owners.map((owner) => {
    const own = tasks.filter((task) => task.owner === owner);
    const { open, done } = summary(own);
    return { owner, open, done, overdue: own.filter((task) => isOverdue(task, date)).length };
  });
}

module.exports = { NO_OWNER, PRIORITY_LABELS, SORTS, STATUSES, createStore, filterTasks, ownerSummary, sortTasks, summary };
