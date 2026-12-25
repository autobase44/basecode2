const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks, today } = require('../lib/tasks');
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

test('an open task is overdue from the day after its due date', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('today is the local date', () => {
  assert.strictEqual(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('a due date must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'soon']) assert.throws(() => store.add({ title: 'a', due }), /real date/);
});

test('an edit changes the fields and keeps the id and done state', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 1, done: true }]);
  store.update(1, { title: ' b ', owner: 'Omar', priority: '5', due: '2026-03-01' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Omar', priority: 5, due: '2026-03-01', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('an edit that is not valid changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const before = structuredClone(store.list());
  assert.throws(() => store.update(1, { title: '', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'b', priority: 9 }), /Priority/);
  assert.deepStrictEqual(store.list(), before);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', due: '2026-03-01', done: true }, { title: 'b' }]);
  const before = structuredClone(store.list()[0]);
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.list().length, 2);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(9), null);
});

test('the search and the owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority once, before the urgent ones', () => {
  const store = createStore([
    { title: 'late', owner: 'Lee', priority: 1, due: '2026-03-09' }, { title: 'late urgent', priority: 5, due: '2026-03-01' },
    { title: 'urgent', priority: 4, due: '2026-03-10' }, { title: 'finished', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- late urgent, due 2026-03-01\n- late (Lee), due 2026-03-09\n\nNeeds attention:\n- urgent');
});
