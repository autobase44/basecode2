const test = require('node:test');
const assert = require('node:assert');
const { createStore, currentDate, filterTasks, isOverdue, sortTasks, summary } = require('../lib/tasks');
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
});

test('a task is overdue from the day after its due date, unless it is done', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09' }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10' }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '' }, today), false);
  assert.strictEqual(currentDate(new Date(2026, 2, 5)), '2026-03-05');
});

test('a due date must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  assert.throws(() => store.add({ title: 'a', due: '2026-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'a', due: 'tomorrow' }), /real date/);
});

test('an edit changes the given fields, and a bad one changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' b ', owner: 'Lee', priority: '5' });
  const edited = { id: 1, title: 'b', owner: 'Lee', priority: 5, due: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [edited]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [edited]);
  assert.strictEqual(store.update(7, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', done: true }, { title: 'b' }]);
  const before = sortTasks(store.list());
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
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

test('the digest lists overdue tasks of any priority, each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'call back', priority: 4, due: '2026-03-10' },
    { title: 'old', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- pay rent (Dana), due 2026-03-01\n- water plants, due 2026-03-09\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});
