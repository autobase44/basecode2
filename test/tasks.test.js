const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, sortTasks, summary, today } = require('../lib/tasks');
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

test('a task is overdue only after its due date and while it is open', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-11', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('today is written like a due date', () => {
  assert.strictEqual(today(new Date(2026, 0, 5)), '2026-01-05');
});

test('a due date is optional but has to be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  assert.throws(() => store.add({ title: 'c', due: '2026-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'c', due: 'tomorrow' }), /real date/);
});

test('an update changes the given fields and keeps the others', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-01-01', done: true }]);
  store.update(1, { title: ' b ', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Dana', priority: 5, due: '2026-01-01', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('an update that is not valid changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'b', priority: 9 }), /Priority/);
  assert.deepStrictEqual([store.list()[0].title, store.list()[0].owner], ['a', 'Dana']);
});

test('a deleted task can be restored once, in its old place', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', due: '2026-01-01', done: true }, { title: 'b', done: true }]);
  const before = sortTasks(store.list());
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(9), null);
});

test('search and owner narrow the list together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest adds open overdue tasks of any priority', () => {
  const store = createStore([
    { title: 'late', owner: 'Dana', priority: 1, due: '2026-03-09' },
    { title: 'late but done', priority: 1, due: '2026-03-09', done: true },
    { title: 'due today', priority: 1, due: '2026-03-10' },
    { title: 'urgent', priority: 5 },
    { title: 'urgent and late', priority: 4, due: '2026-03-01' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'), [
    'Needs attention:', '- urgent', '- urgent and late - overdue, was due 2026-03-01', '- late (Dana) - overdue, was due 2026-03-09',
  ].join('\n'));
});
