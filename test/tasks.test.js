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

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('an open task is overdue only after its due date', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 2, 5)), '2026-03-05');
});

test('a due date must be a real date', () => {
  assert.strictEqual(createStore().add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
});

test('a refused edit leaves the task as it was', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2 }]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { owner: 'Lee', priority: 9 }), /1 to 5/);
  assert.strictEqual(store.list()[0].owner, 'Dana');
  store.update(1, { title: 'b', owner: ' Lee ', priority: '4' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Lee', priority: 4, due: '', done: false }]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task comes back unchanged, once', () => {
  const store = createStore([{ title: 'a', due: '2026-01-02', done: true }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.list().length, 2);
});

test('search and owner narrow the list together', () => {
  const { list } = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(list(), { owner: 'Dana' })), ['Pay rent', 'Call']);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: 'pay', owner: 'Dana' })), ['Pay rent']);
});

test('the digest lists overdue tasks of any priority once, before the urgent ones', () => {
  const { list } = createStore([
    { title: 'late and urgent', priority: 5, due: '2026-03-01' },
    { title: 'late', owner: 'Lee', priority: 1, due: '2026-03-09' },
    { title: 'urgent', priority: 4, due: '2026-03-10' },
    { title: 'late but done', due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(list(), '2026-03-10'),
    'Overdue:\n- late and urgent, due 2026-03-01\n- late (Lee), due 2026-03-09\n\nNeeds attention:\n- urgent');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});
