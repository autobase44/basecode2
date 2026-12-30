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
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

const mixed = () => createStore([
  { title: 'no date or owner', priority: 5 },
  { title: 'late', owner: 'omar', priority: 4, due: '2027-02-01' },
  { title: 'soon', owner: 'Omar', priority: 1, due: '2026-12-31' },
  { title: 'dana', owner: 'Dana', priority: 2, due: '2027-02-01' },
  { title: 'done', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
]).list();

test('by due date, the earliest comes first, ties go by priority and undated tasks follow', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'due')), ['soon', 'late', 'dana', 'no date or owner', 'done']);
});

test('by owner, names go A to Z whatever their case, ties go by priority and unowned tasks follow', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'owner')), ['dana', 'late', 'soon', 'no date or owner', 'done']);
});

test('a due date is optional but must be real', () => {
  assert.strictEqual(createStore().add({ title: 'a' }).due, '');
  assert.throws(() => createStore().add({ title: 'a', due: '2027-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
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
