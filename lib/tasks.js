// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

// Due dates are plain calendar days, 'YYYY-MM-DD', or '' for no due date.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const isValidDate = (value) => DATE_PATTERN.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

/** Today's date as 'YYYY-MM-DD' in the server's local time zone. */
function today(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '', due = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const dueDate = String(due || '').trim();
    if (dueDate && !isValidDate(dueDate)) throw new Error('Due date must be a valid YYYY-MM-DD date');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, due: dueDate, done: false };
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

// Inside a priority: soonest due date first, tasks without a due date after dated ones.
const byDue = (a, b) => (a.due ? 0 : 1) - (b.due ? 0 : 1) || a.due.localeCompare(b.due);

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || byDue(a, b) || a.id - b.id);
}

const isOverdue = (task, day = today()) => !task.done && Boolean(task.due) && task.due < day;

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, summary, isOverdue, today };
