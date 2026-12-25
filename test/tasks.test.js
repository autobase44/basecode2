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
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

test('an open task is overdue from the day after its due date', () => {
  const task = createStore().add({ title: 'a', due: '2026-03-10' });
  assert.strictEqual(isOverdue(task, '2026-03-10'), false);
  assert.strictEqual(isOverdue(task, '2026-03-11'), true);
  assert.strictEqual(isOverdue({ ...task, done: true }, '2026-03-11'), false);
  assert.strictEqual(isOverdue({ ...task, due: '' }, '2026-03-11'), false);
  assert.strictEqual(today(new Date(2026, 2, 9)), '2026-03-09');
});

test('a due date must be a real date', () => {
  for (const due of ['tomorrow', '2026-02-30', '2026-13-01']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
});

test('an edit changes the given fields and an invalid one changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' b ', owner: 'Lee', priority: '5', id: 9, done: false });
  const expected = { title: 'b', owner: 'Lee', priority: 5, due: '2026-03-10', id: 1, done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(2, { title: 'x' }), null);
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
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists open overdue tasks of any priority, each task once', () => {
  const store = createStore([
    { title: 'late', owner: 'Lee', priority: 1, due: '2026-03-01' },
    { title: 'late and urgent', priority: 5, due: '2026-03-02' },
    { title: 'late but done', priority: 5, due: '2026-03-01', done: true },
    { title: 'due today', priority: 4, due: '2026-03-10' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- late and urgent, due 2026-03-02\n- late (Lee), due 2026-03-01\n\nNeeds attention:\n- due today');
});
