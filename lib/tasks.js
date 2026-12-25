const { isDate } = require('./due');

// Priority: 5 is the most urgent, 1 the least.
const PRIORITY_LABELS = { 5: 'Urgent', 4: 'High', 3: 'Normal', 2: 'Low', 1: 'Someday' };

/** The editable fields of a task, trimmed and checked. */
function validate({ title, priority = 3, owner = '', due = '' }) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('A task needs a title');
  if (!PRIORITY_LABELS[Number(priority)]) throw new Error('Priority must be 1 to 5');
  if (due && !isDate(due)) throw new Error('The due date must be a real date');
  return { title: clean, priority: Number(priority), owner: String(owner).trim(), due };
}

function createStore(seed = []) {
  let nextId = 1;
  const tasks = [];
  const deleted = new Map();
  const find = (id) => tasks.find((entry) => entry.id === Number(id)) || null;
  const add = (fields) => {
    const task = { id: nextId, ...validate(fields), done: false };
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
    update(id, fields) {
      const task = find(id);
      return task && Object.assign(task, validate({ ...task, ...fields }));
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

function sortTasks(tasks) {
  return tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || b.priority - a.priority || a.id - b.id);
}

/** Tasks whose title or owner contains `q`, limited to one owner when given. */
function filterTasks(tasks, { q = '', owner = '' } = {}) {
  const text = q.trim().toLowerCase();
  return tasks.filter((task) => (!owner || task.owner === owner)
    && (!text || `${task.title}\n${task.owner}`.toLowerCase().includes(text)));
}

function summary(tasks) {
  const done = tasks.filter((task) => task.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}

module.exports = { PRIORITY_LABELS, createStore, filterTasks, sortTasks, summary };
