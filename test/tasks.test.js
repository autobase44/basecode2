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

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
  store.toggle(3);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 3, open: 0 });
  [1, 2, 3].forEach((id) => store.toggle(id));
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 0, open: 3 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

test('sorting by due date puts the earliest first, then tasks without a date, then done tasks', () => {
  const store = createStore([
    { title: 'no date', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'sooner', priority: 1, due: '2026-12-31' },
    { title: 'done', due: '2026-01-01', done: true }, { title: 'later but urgent', priority: 5, due: '2027-02-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'later but urgent', 'later', 'no date', 'done']);
});

test('sorting by owner is alphabetical, then tasks without an owner, then done tasks', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'blank', priority: 4, owner: '  ' }, { title: 'omar', owner: 'Omar' },
    { title: 'dana', owner: 'dana' }, { title: 'done', owner: 'Abe', done: true }, { title: 'dana urgent', owner: 'Dana', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana urgent', 'dana', 'omar', 'nobody', 'blank', 'done']);
});

test('an unknown sort falls back to priority', () => {
  const store = createStore([{ title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }]);
  for (const sort of ['nope', 'toString', '', undefined]) {
    assert.deepStrictEqual(titles(sortTasks(store.list(), sort)), ['urgent', 'low']);
  }
});

test('a due date is optional but must be a real day', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-30', '2027-13-01', 'tomorrow', '2027-1-5']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
});
