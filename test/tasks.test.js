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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

const mixed = () => createStore([
  { title: 'no date', owner: 'omar', priority: 5 },
  { title: 'later', owner: 'Dana', priority: 1, due: '2027-02-01' },
  { title: 'finished', owner: 'Ada', priority: 5, due: '2026-01-01', done: true },
  { title: 'sooner', priority: 2, due: '2027-01-15' },
  { title: 'sooner and urgent', owner: 'Omar', priority: 4, due: '2027-01-15' },
]).list();

test('sorting by due date puts the soonest first, then the undated, then the done', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'due')), ['sooner and urgent', 'sooner', 'later', 'no date', 'finished']);
});

test('sorting by owner ignores case and puts tasks without an owner after the others', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'owner')), ['later', 'no date', 'sooner and urgent', 'sooner', 'finished']);
});

test('a due date must be a real date', () => {
  for (const due of ['2027-02-30', '2027-13-01', 'soon']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
  assert.strictEqual(createStore().add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const tasks = createStore([
    { title: 'a', owner: 'Omar', due: '2027-01-09' },
    { title: 'b', owner: ' omar ', due: '2027-01-10' },
    { title: 'c', owner: 'Omar', due: '2027-01-01', done: true },
    { title: 'd', due: '2027-01-01' },
    { title: 'e', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2027-01-10'), [
    { owner: 'Dana', open: 1, done: 0, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
});

test('the owner summary covers only the tasks it is given', () => {
  const tasks = createStore([{ title: 'a', owner: 'Dana' }, { title: 'b', owner: 'Omar' }]).list();
  assert.deepStrictEqual(ownerSummary(tasks.slice(0, 1)), [{ owner: 'Dana', open: 1, done: 0, overdue: 0 }]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
