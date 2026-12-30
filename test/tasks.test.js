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

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'open' }, { title: 'done', done: true }, { title: 'also open' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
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

test('sorting by due date puts the earliest first, undated tasks after and done tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'done', due: '2026-01-01', done: true },
    { title: 'sooner', due: '2027-01-15' }, { title: 'sooner and urgent', due: '2027-01-15', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner and urgent', 'sooner', 'later', 'undated', 'done']);
});

test('sorting by owner goes A to Z in any case, with unowned tasks after and done tasks last', () => {
  const store = createStore([
    { title: 'unowned', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'done', owner: 'Abe', done: true },
    { title: 'dana', owner: 'dana' }, { title: 'dana urgent', owner: 'Dana', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana urgent', 'dana', 'omar', 'unowned', 'done']);
});

test('a due date is optional but must be real', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.strictEqual(store.add({ title: 'dated', due: '2027-01-31' }).due, '2027-01-31');
  for (const due of ['2027-02-30', 'soon', '2027-1-5']) {
    assert.throws(() => store.add({ title: 'bad date', due }), /must be a real date/);
  }
});
