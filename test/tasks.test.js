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

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

const mixed = () => createStore([
  { title: 'no date', owner: 'omar', priority: 5 },
  { title: 'later', owner: '', priority: 4, due: '2027-02-01' },
  { title: 'finished', owner: 'Ada', priority: 5, due: '2026-01-01', done: true },
  { title: 'sooner', owner: 'Zoe', priority: 1, due: '2027-01-15' },
  { title: 'same day, higher', owner: 'Dana', priority: 3, due: '2027-01-15' },
]).list();

test('sorting by due date puts the earliest first, then undated, then done', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'due')), ['same day, higher', 'sooner', 'later', 'no date', 'finished']);
});

test('sorting by owner ignores case and puts unowned after owned, then done', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'owner')), ['same day, higher', 'no date', 'sooner', 'later', 'finished']);
});

test('a due date is optional but must be a real day', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-29', '2027-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
  assert.strictEqual(store.list().length, 2);
});
