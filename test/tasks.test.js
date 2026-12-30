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

test('sorting by due date or owner puts blanks after the rest and done tasks last', () => {
  const store = createStore([
    { title: 'blank', priority: 5 },
    { title: 'late', owner: 'Ann', due: '2027-02-01', priority: 1 },
    { title: 'soon', owner: 'Zoe', due: '2027-01-05', priority: 1 },
    { title: 'soon urgent', owner: 'Zoe', due: '2027-01-05', priority: 5 },
    { title: 'done', owner: 'Ann', due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon urgent', 'soon', 'late', 'blank', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['late', 'soon urgent', 'soon', 'blank', 'done']);
});

test('a due date is optional but must be real', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2027-01-31' }).due, '2027-01-31');
  assert.throws(() => store.add({ title: 'c', due: '2027-02-30' }), /due date/);
  assert.throws(() => store.add({ title: 'd', due: 'soon' }), /due date/);
});

test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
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
