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

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'open' }, { title: 'also open' }, { title: 'finished', done: true }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const store = createStore([
    { title: 'unowned' },
    { title: 'late', owner: 'Omar', due: '2027-01-09' },
    { title: 'due today', owner: 'Omar', due: '2027-01-10' },
    { title: 'late but done', owner: 'Omar', due: '2027-01-01', done: true },
    { title: 'one', owner: 'Dana' }, { title: 'same person', owner: 'dana', due: '2027-01-11' },
  ]);
  assert.deepStrictEqual(ownerSummary(store.list(), '2027-01-10'), [
    { owner: 'Dana', open: 2, done: 0, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
});

test('sorting by due date puts the soonest first and tasks without a date after them', () => {
  const store = createStore([
    { title: 'no date', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'done', due: '2026-01-01', done: true },
    { title: 'soon', due: '2027-01-05' }, { title: 'soon and urgent', due: '2027-01-05', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon and urgent', 'soon', 'later', 'no date', 'done']);
});

test('sorting by owner is alphabetical, ignores case and puts tasks without an owner after them', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'done', owner: 'Ana', done: true },
    { title: 'dana', owner: 'dana' }, { title: 'dana urgent', owner: 'Dana', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana urgent', 'dana', 'omar', 'nobody', 'done']);
});

test('an unknown sort falls back to priority', () => {
  const store = createStore([{ title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }]);
  for (const sort of ['color', 'constructor']) assert.deepStrictEqual(titles(sortTasks(store.list(), sort)), ['urgent', 'low']);
});

test('a due date is optional but has to be real', () => {
  assert.strictEqual(createStore().add({ title: 'someday' }).due, '');
  for (const due of ['tomorrow', '2027-02-30']) assert.throws(() => createStore().add({ title: 'x', due }), /real date/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
