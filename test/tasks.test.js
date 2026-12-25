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

test('a task is overdue the day after its due date, unless it is done', () => {
  const task = { due: '2026-03-10', done: false };
  assert.strictEqual(isOverdue(task, '2026-03-10'), false);
  assert.strictEqual(isOverdue(task, '2026-03-11'), true);
  assert.strictEqual(isOverdue({ ...task, done: true }, '2026-03-11'), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, '2026-03-11'), false);
  assert.strictEqual(today(new Date(2026, 2, 5)), '2026-03-05');
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'a', due: '2026-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
  assert.strictEqual(createStore().add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
});

test('an edit changes the fields, and a refused edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5', due: '2026-03-10' });
  const edited = { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [edited]);
  assert.throws(() => store.update(1, { title: '', priority: 1 }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'x', priority: 9 }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [edited]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', due: '2026-03-10', done: true }, { title: 'b' }]);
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
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks first and each task once', () => {
  const store = createStore([
    { title: 'late and urgent', owner: 'Dana', priority: 5, due: '2026-03-01' }, { title: 'late', priority: 1, due: '2026-03-09' },
    { title: 'late but done', priority: 5, due: '2026-03-01', done: true }, { title: 'urgent', priority: 4, due: '2026-03-10' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- late and urgent (Dana), due 2026-03-01\n- late, due 2026-03-09\n\nNeeds attention:\n- urgent');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});
