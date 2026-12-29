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

const mixed = () => createStore([
  { title: 'no date or owner', priority: 5 },
  { title: 'later', owner: 'Zoe', due: '2027-02-01', priority: 4 },
  { title: 'sooner', owner: 'adam', due: '2027-01-05', priority: 1 },
  { title: 'sooner and urgent', owner: 'Ben', due: '2027-01-05', priority: 5 },
  { title: 'finished', owner: 'Aaron', due: '2026-01-01', priority: 5, done: true },
]).list();

test('sorting by due date puts the earliest first, then undated, then done tasks', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'due')), ['sooner and urgent', 'sooner', 'later', 'no date or owner', 'finished']);
});

test('sorting by owner ignores case and puts tasks without an owner after the rest', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'owner')), ['sooner', 'sooner and urgent', 'later', 'no date or owner', 'finished']);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  assert.throws(() => store.add({ title: 'c', due: '2027-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'd', due: 'soon' }), /real date/);
});
