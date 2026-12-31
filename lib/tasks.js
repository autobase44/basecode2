// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const add = ({ title, priority = 3, owner = '' }) => {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('A task needs a title');
    if (!PRIORITY_LABELS[priority]) throw new Error('Priority must be 1 to 5');
    const task = { id: nextId++, title: clean, priority: Number(priority), owner, done: false };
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
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

function filterTasks(tasks, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return tasks.slice();
  return tasks.filter((task) => String(task.title).toLowerCase().includes(needle)
    || String(task.owner).toLowerCase().includes(needle));
}

function summary(tasks) {
  const done = tasks.map((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, sortTasks, filterTasks, summary };
