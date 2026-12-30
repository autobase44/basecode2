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
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('sorting by due date puts the earliest first and tasks without one after', () => {
  const store = createStore([
    { title: 'none', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'sooner', due: '2027-01-15' },
    { title: 'done', due: '2027-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'later', 'none', 'done']);
});

test('sorting by owner ignores case, breaks ties by priority and puts tasks without one after', () => {
  const store = createStore([
    { title: 'none', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'dana low', owner: 'dana', priority: 1 },
    { title: 'dana high', owner: 'Dana', priority: 4 }, { title: 'done', owner: 'Ann', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana high', 'dana low', 'omar', 'none', 'done']);
});

test('a due date is optional but must be a real date', () => {
  assert.strictEqual(createStore().add({ title: 'a' }).due, '');
  assert.strictEqual(createStore().add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-30', 'tomorrow']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /must be a real date/);
  }
});
