const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary } = require('../lib/tasks');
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
});

test('a task is overdue the day after its due date, unless it is done', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'soon']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
});

test('an edit changes the given fields and an invalid edit changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' b ', owner: 'Lee', priority: '5' });
  const expected = { id: 1, title: 'b', owner: 'Lee', priority: 5, due: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'c', priority: 9 }), /1 to 5/);
  assert.throws(() => store.update(1, { title: 'c', due: 'soon' }), /real date/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once with the same details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-03-10', done: true }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.list().length, 2);
});

test('the search and the owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority first, and each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' }, { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'call back', priority: 4, due: '2026-03-10' }, { title: 'finished', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- pay rent (Dana), due 2026-03-01\n- water plants, due 2026-03-09\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});

test('tasks sort by due date or owner, with empty values after the others and done tasks last', () => {
  const tasks = createStore([
    { title: 'no date, no owner', priority: 5 },
    { title: 'late Omar', owner: 'Omar', priority: 1, due: '2026-03-09' },
    { title: 'soon dana', owner: 'dana', priority: 2, due: '2026-03-01' },
    { title: 'late Dana', owner: 'dana', priority: 4, due: '2026-03-09' },
    { title: 'done', owner: 'Adam', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['soon dana', 'late Dana', 'late Omar', 'no date, no owner', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['late Dana', 'soon dana', 'late Omar', 'no date, no owner', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), titles(sortTasks(tasks)));
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  const tasks = createStore([
    { title: 'a', due: '2026-03-09' },
    { title: 'b', owner: 'Omar', due: '2026-03-10' },
    { title: 'c', owner: 'Dana', due: '2026-03-09' },
    { title: 'd', owner: 'Dana', due: '2026-03-09', done: true },
    { title: 'e', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-03-10'), [
    { owner: 'Dana', open: 2, done: 1, overdue: 1 },
    { owner: 'Omar', open: 1, done: 0, overdue: 0 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
