// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const DUE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Due dates are plain calendar days, so they compare as YYYY-MM-DD strings. */
function todayKey(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function cleanDueDate(value) {
  const clean = String(value || '').trim();
  if (!clean) return '';
  const parsed = DUE_DATE_PATTERN.test(clean) && todayKey(new Date(`${clean}T00:00:00`));
  if (parsed !== clean) throw new Error('Due date must be YYYY-MM-DD');
  return clean;
}

/** A task is overdue once its day has passed; finished tasks never are. */
function isOverdue(task, today = todayKey()) {
  return Boolean(task.dueDate) && !task.done && task.dueDate < today;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', dueDate = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = {
      id: nextId++, title: clean, priority: Number(priority), owner, dueDate: cleanDueDate(dueDate), done: false,
    };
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

/** Soonest due first; tasks without a due date come last within their priority. */
function compareDue(a, b) {
  if (a.dueDate === b.dueDate) return 0;
  if (!a.dueDate) return 1;
  if (!b.dueDate) return -1;
  return a.dueDate < b.dueDate ? -1 : 1;
}

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) =>
    Number(a.done) - Number(b.done) || b.priority - a.priority || compareDue(a, b) || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, todayKey };
