const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, filterTasks, summary, isOverdue } = require('../lib/tasks');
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
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('an open task is overdue from the day after its due date', () => {
  const task = { due: '2026-03-10', done: false };
  assert.strictEqual(isOverdue(task, '2026-03-10'), false);
  assert.strictEqual(isOverdue(task, '2026-03-11'), true);
  assert.strictEqual(isOverdue({ ...task, done: true }, '2026-03-11'), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, '2026-03-11'), false);
});

test('a due date must be a real date', () => {
  const store = createStore();
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'a', due }), /real date/);
  }
  assert.strictEqual(store.add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
});

test('an edit changes the given fields, and an invalid one changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10' }]);
  store.update(1, { title: ' b ', priority: '5' });
  const expected = { id: 1, title: 'b', owner: 'Dana', priority: 5, due: '2026-03-10', done: false };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'c', priority: '9' }), /Priority/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'c' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', done: true, due: '2026-03-10' }, { title: 'b' }]);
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
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay Lee', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay Lee']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest also lists open overdue tasks of any priority', () => {
  const store = createStore([
    { title: 'late', owner: 'Lee', priority: 1, due: '2026-03-09' },
    { title: 'late but done', priority: 1, due: '2026-03-09', done: true },
    { title: 'due today', priority: 1, due: '2026-03-10' },
    { title: 'late and urgent', priority: 5, due: '2026-03-01' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'), [
    'Needs attention:', '- late and urgent - overdue, was due Mar 1, 2026', '- late (Lee) - overdue, was due Mar 9, 2026',
  ].join('\n'));
});
