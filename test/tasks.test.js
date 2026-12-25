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

test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('a task is overdue only when it is open and due before today', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-11', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 2, 5)), '2026-03-05');
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  assert.throws(() => store.add({ title: 'c', due: '2026-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'c', due: 'soon' }), /real date/);
});

test('editing changes the fields and keeps the rest of the task', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true, due: '2026-03-10' }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-10', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('a refused edit leaves the task unchanged', () => {
  const store = createStore([{ title: 'old', owner: 'Dana' }]);
  const before = { ...store.list()[0] };
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'new', priority: '9' }), /1 to 5/);
  assert.throws(() => store.update(1, { title: 'new', due: '2026-02-30' }), /real date/);
  assert.deepStrictEqual(store.list()[0], before);
});

test('a deleted task can be restored once, exactly as it was', () => {
  const store = createStore([{ title: 'a', done: true, due: '2026-03-10' }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.list().length, 2);
});

test('search and owner narrow the list together', () => {
  const { list } = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay taxes', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: ' PAY ' })), ['Pay rent', 'Pay taxes']);
  assert.deepStrictEqual(titles(filterTasks(list(), { owner: 'Dana' })), ['Pay rent', 'Call bank']);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(list()).length, 3);
});

test('the digest lists overdue tasks of any priority, each once', () => {
  const store = createStore([
    { title: 'late and urgent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'late and low', priority: 1, due: '2026-03-09' },
    { title: 'late but done', priority: 5, due: '2026-03-01', done: true },
    { title: 'due today', priority: 4, due: '2026-03-10' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- late and urgent (Dana), due 2026-03-01\n- late and low, due 2026-03-09\n\nNeeds attention:\n- due today');
  assert.strictEqual(digest([], '2026-03-10'), 'Nothing urgent today.');
});
