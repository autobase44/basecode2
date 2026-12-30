const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, ownerSummary, sortTasks, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('tasks sort by due date or owner, with missing values after the rest and done tasks last', () => {
  const store = createStore([
    { title: 'none', priority: 5 },
    { title: 'later', owner: 'Omar', due: '2027-02-01' },
    { title: 'soon', owner: 'dana', due: '2027-01-05', priority: 1 },
    { title: 'soon urgent', owner: 'Lee', due: '2027-01-05', priority: 5 },
    { title: 'done', owner: 'Abe', due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon urgent', 'soon', 'later', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['soon', 'soon urgent', 'later', 'none', 'done']);
});

test('a due date is optional but must be real', () => {
  assert.strictEqual(createStore().add({ title: 'a' }).due, '');
  assert.throws(() => createStore().add({ title: 'a', due: '2027-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
});

test('the summary counts done and open tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('the owner summary counts open, done and overdue tasks and follows the filters', () => {
  const day = '2027-01-10';
  const tasks = createStore([
    { title: 'late', owner: 'Omar', due: '2027-01-09' },
    { title: 'due today', owner: 'Omar', due: day },
    { title: 'late but done', owner: 'Dana', due: '2027-01-01', done: true },
    { title: 'no date', owner: 'Dana' },
    { title: 'nobody', due: '2027-01-02' },
  ]).list();
  const count = (filters) => ownerSummary(filterTasks(tasks, filters, day), day);
  assert.deepStrictEqual(count(), [
    { owner: 'Dana', open: 1, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 0, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
  assert.deepStrictEqual(count({ owner: 'Omar' }), [{ owner: 'Omar', open: 2, done: 0, overdue: 1 }]);
  assert.deepStrictEqual(count({ status: 'done' }), [{ owner: 'Dana', open: 0, done: 1, overdue: 0 }]);
  assert.deepStrictEqual(count({ owner: 'Omar', status: 'overdue' }), [{ owner: 'Omar', open: 1, done: 0, overdue: 1 }]);
  assert.deepStrictEqual(count({ owner: 'Dana', status: 'overdue' }), []);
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
