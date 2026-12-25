// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

const pad = (value) => String(value).padStart(2, '0');

/** A local calendar day as YYYY-MM-DD, the format due dates use. */
function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Keeps a due date as YYYY-MM-DD, or null when there is none. */
function cleanDue(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new Error('Due date must be YYYY-MM-DD');
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error('Due date must be a real date');
  }
  return text;
}

/** An open task is overdue once its due day is before today. */
function isOverdue(task, today = dateKey()) {
  return Boolean(task.due) && !task.done && task.due < today;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = null }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due: cleanDue(due), done: false };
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

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done)
    || b.priority - a.priority
    // Soonest due first inside a priority; undated tasks go last.
    || (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31')
    || a.id - b.id);
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, dateKey, isOverdue };
