const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, sortTasks, summary } = require('../lib/tasks');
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

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

test('an open task is overdue from the day after its due date', () => {
  const task = { done: false, due: '2026-03-10' };
  assert.strictEqual(isOverdue(task, '2026-03-10'), false);
  assert.strictEqual(isOverdue(task, '2026-03-11'), true);
  assert.strictEqual(isOverdue({ ...task, done: true }, '2026-03-11'), false);
  assert.strictEqual(isOverdue({ done: false, due: '' }, '2026-03-11'), false);
});

test('a due date must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  ['2026-02-30', '2026-13-01', 'soon'].forEach((due) => {
    assert.throws(() => store.add({ title: 'b', due }), /real date/);
  });
  assert.strictEqual(store.list().length, 1);
});

test('editing changes the given fields and keeps the rest', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' b ', owner: 'Omar', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Omar', priority: 5, due: '2026-03-10', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('a refused edit leaves the task as it was', () => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const before = { ...store.list()[0] };
  [{ title: ' ', owner: 'Omar' }, { title: 'b', priority: '9' }, { title: 'b', due: '2026-02-30' }].forEach((changes) => {
    assert.throws(() => store.update(1, changes));
  });
  assert.deepStrictEqual(store.list()[0], before);
});

test('a deleted task can be restored once, with its details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-03-10', done: true }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.list().length, 2);
});

test('search and owner filter narrow the list together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest adds open overdue tasks of any priority, once each', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'due today', priority: 1, due: '2026-03-10' },
    { title: 'finished', priority: 1, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'), [
    'Needs attention:',
    '- pay rent (Dana) - overdue, was due Mar 1, 2026',
    '- water plants - overdue, was due Mar 9, 2026',
  ].join('\n'));
});
