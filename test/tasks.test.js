const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, ownerSummary } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('sorting by due date puts the earliest first, then undated, then done', () => {
  const store = createStore([
    { title: 'undated', priority: 5 }, { title: 'done', due: '2026-01-01', done: true },
    { title: 'later', due: '2027-02-01' }, { title: 'sooner', due: '2026-12-30' }, { title: 'sooner urgent', due: '2026-12-30', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner urgent', 'sooner', 'later', 'undated', 'done']);
});

test('sorting by owner is alphabetical whatever the case, then unowned, then done', () => {
  const store = createStore([
    { title: 'unowned', owner: '  ', priority: 5 }, { title: 'done', owner: 'Abe', done: true },
    { title: 'omar', owner: 'Omar' }, { title: 'dana', owner: 'dana' }, { title: 'dana urgent', owner: 'Dana', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana urgent', 'dana', 'omar', 'unowned', 'done']);
});

test('a due date is optional but must be real', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-29', '2027-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
  assert.strictEqual(store.list().length, 2);
});

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'open' }, { title: 'done', done: true }, { title: 'also open' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('the owner summary counts open, done and overdue tasks, with unowned tasks last', () => {
  const store = createStore([
    { title: 'unowned' }, { title: 'late', owner: 'Omar', due: '2026-12-29' }, { title: 'today', owner: 'omar', due: '2026-12-30' },
    { title: 'late but done', owner: 'Dana', due: '2026-12-01', done: true }, { title: 'undated', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(ownerSummary(store.list(), '2026-12-30'), [
    { owner: 'Dana', open: 1, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 0, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  store.toggle(2);
  assert.deepStrictEqual(ownerSummary(store.list(), '2026-12-30')[1], { owner: 'Omar', open: 1, done: 1, overdue: 0 });
  assert.deepStrictEqual(ownerSummary([]), []);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
