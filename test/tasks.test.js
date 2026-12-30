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

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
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

test('sorting by due date puts the earliest first and tasks without one after', () => {
  const store = createStore([
    { title: 'no date', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'sooner', due: '2027-01-15' },
    { title: 'done', due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'later', 'no date', 'done']);
});

test('sorting by owner ignores case, keeps priority within an owner and puts unowned tasks after', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'dana low', owner: 'dana', priority: 1 },
    { title: 'dana high', owner: 'Dana', priority: 4 }, { title: 'done', owner: 'Abe', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana high', 'dana low', 'omar', 'nobody', 'done']);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'a', due: '2027-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
});

test('the owner summary counts open, done and overdue tasks per owner, unowned last', () => {
  const store = createStore([
    { title: 'a', due: '2027-01-09' },
    { title: 'b', owner: 'Omar', due: '2027-01-10' },
    { title: 'c', owner: 'Dana', due: '2027-01-09' },
    { title: 'd', owner: 'dana ', due: '2027-01-01', done: true },
    { title: 'e', owner: 'Dana' },
    { title: 'f', owner: 'Abe', done: true },
  ]);
  assert.deepStrictEqual(ownerSummary(store.list(), '2027-01-10'), [
    { owner: 'Abe', open: 0, done: 1, overdue: 0 },
    { owner: 'Dana', open: 2, done: 1, overdue: 1 },
    { owner: 'Omar', open: 1, done: 0, overdue: 0 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
});
