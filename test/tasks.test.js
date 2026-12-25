const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('within one priority the soonest due date comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 },
    { title: 'later', priority: 3, due: '2026-03-10' },
    { title: 'soonest', priority: 3, due: '2026-02-01' },
    { title: 'urgent', priority: 5, due: '2026-04-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'soonest', 'later', 'undated']);
});

test('a due date is optional but must be a real calendar date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date' }).due, null);
  assert.strictEqual(store.add({ title: 'dated', due: '2026-01-31' }).due, '2026-01-31');
  assert.throws(() => store.add({ title: 'bad', due: '2026-02-31' }), /real date/);
  assert.throws(() => store.add({ title: 'bad', due: 'next week' }), /real date/);
});

test('only open tasks past their due date are overdue', () => {
  const [overdue, future, finished, undated] = createStore([
    { title: 'late', due: '2026-01-01' },
    { title: 'soon', due: '2026-01-10' },
    { title: 'done late', due: '2026-01-01', done: true },
    { title: 'no date' },
  ]).list();
  assert.strictEqual(isOverdue(overdue, '2026-01-05'), true);
  assert.strictEqual(isOverdue(future, '2026-01-05'), false);
  assert.strictEqual(isOverdue(finished, '2026-01-05'), false);
  assert.strictEqual(isOverdue(undated, '2026-01-05'), false);
  assert.strictEqual(isOverdue(overdue, '2026-01-01'), false);
});

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
