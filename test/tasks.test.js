const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, localToday, sortTasks, summary } = require('../lib/tasks');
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

test('a task is overdue only when it is open and its due date has passed', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, today), false);
  assert.strictEqual(localToday(new Date(2026, 2, 9, 23, 59)), '2026-03-09');
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'soon']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
});

test('an update changes the fields, and an invalid one changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true }]);
  store.update(1, { title: ' new ', owner: ' Lee ', priority: '5', due: '2026-03-10' });
  const expected = { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', priority: 1 }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'x', priority: 9 }), /Priority/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-03-10', done: true }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.list().length, 2);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and owner narrow the list together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay taxes', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' pay ' })), ['Pay rent', 'Pay taxes']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PAY', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority once, before the urgent ones', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'call back', priority: 4, due: '2026-03-10' },
    { title: 'finished', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- pay rent (Dana), due 2026-03-01\n- water plants, due 2026-03-09\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});
