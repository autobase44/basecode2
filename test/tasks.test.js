const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('tasks due soonest come first inside a priority, undated last', () => {
  const store = createStore([
    { title: 'later', priority: 3, due: '2026-03-01' },
    { title: 'undated', priority: 3 },
    { title: 'soon', priority: 3, due: '2026-01-05' },
    { title: 'urgent undated', priority: 5 },
    { title: 'urgent dated', priority: 5, due: '2026-06-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())),
    ['urgent dated', 'urgent undated', 'soon', 'later', 'undated']);
});

test('a due date must be a real calendar date', () => {
  const store = createStore();
  assert.throws(() => store.add({ title: 'no such day', due: '2026-02-31' }), /real date/);
  assert.throws(() => store.add({ title: 'not a date', due: 'next friday' }), /real date/);
  assert.strictEqual(store.add({ title: 'no due date' }).due, '');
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
