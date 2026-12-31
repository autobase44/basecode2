const test = require('node:test');
const assert = require('node:assert');
const { createStore, isOverdue, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('a due date is optional and must be a real calendar day', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date' }).dueDate, null);
  assert.strictEqual(store.add({ title: 'empty', dueDate: '' }).dueDate, null);
  assert.strictEqual(store.add({ title: 'dated', dueDate: '2026-03-04' }).dueDate, '2026-03-04');
  assert.throws(() => store.add({ title: 'bad', dueDate: '4 March' }), /Due date/);
  assert.throws(() => store.add({ title: 'bad', dueDate: '2026-02-30' }), /real date/);
});

test('only open tasks whose day has passed are overdue', () => {
  const store = createStore([
    { title: 'yesterday', dueDate: '2026-03-04' },
    { title: 'today', dueDate: '2026-03-05' },
    { title: 'later', dueDate: '2026-03-06' },
    { title: 'no date' },
  ]);
  const now = new Date(2026, 2, 5, 23, 0);
  const overdue = store.list().filter((task) => isOverdue(task, now)).map((task) => task.title);
  assert.deepStrictEqual(overdue, ['yesterday']);
  store.toggle(store.list()[0].id);
  assert.strictEqual(isOverdue(store.list()[0], now), false, 'a done task is never overdue');
});

test('inside a priority the soonest due date comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'no date', priority: 3 },
    { title: 'later', priority: 3, dueDate: '2026-05-20' },
    { title: 'sooner', priority: 3, dueDate: '2026-05-02' },
    { title: 'urgent no date', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent no date', 'sooner', 'later', 'no date']);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
