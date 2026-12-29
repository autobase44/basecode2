const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary } = require('../lib/tasks');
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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('tasks sort by due date, owner or priority, with done tasks last', () => {
  const store = createStore([
    { title: 'no date', priority: 5 },
    { title: 'later', owner: 'bea', priority: 1, due: '2027-02-01' },
    { title: 'soon', owner: 'Cy', priority: 2, due: '2027-01-05' },
    { title: 'finished', owner: 'Al', priority: 5, due: '2026-01-01', done: true },
    { title: 'soon and urgent', owner: 'Bea', priority: 4, due: '2027-01-05' },
  ]);
  const order = (sort) => titles(sortTasks(store.list(), sort));
  assert.deepStrictEqual(order('due'), ['soon and urgent', 'soon', 'later', 'no date', 'finished']);
  assert.deepStrictEqual(order('owner'), ['soon and urgent', 'later', 'soon', 'no date', 'finished']);
  assert.deepStrictEqual(order('priority'), ['no date', 'soon and urgent', 'soon', 'later', 'finished']);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-30', 'tomorrow', '2027-13-01']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
  assert.strictEqual(store.list().length, 2);
});
