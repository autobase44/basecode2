const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, sortTasks, summary } = require('../lib/tasks');
const { isDate, isOverdue, todayISO } = require('../lib/due');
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

test('only open tasks due before today are overdue', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, today), false);
});

test('a due date must be a real date', () => {
  assert.strictEqual(isDate('2028-02-29'), true);
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
  assert.strictEqual(todayISO(new Date(2026, 0, 5)), '2026-01-05');
});

test('an edit changes the given fields and keeps the others', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-09', done: true }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-09', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('a refused edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana' }]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { owner: 'Lee', priority: '9' }), /1 to 5/);
  assert.deepStrictEqual([store.list()[0].title, store.list()[0].owner], ['old', 'Dana']);
});

test('a deleted task can be restored once with all its details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-03-09', done: true }, { title: 'b' }]);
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
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay taxes', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay taxes']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest adds overdue tasks of any priority and skips done ones', () => {
  const store = createStore([
    { title: 'water plants', owner: 'Lee', priority: 1, due: '2026-03-09' },
    { title: 'pay rent', priority: 5, due: '2026-03-10' },
    { title: 'old and done', priority: 1, due: '2026-03-01', done: true },
    { title: 'later', priority: 3, due: '2026-03-11' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Needs attention:\n- pay rent\n- water plants (Lee) - overdue, was due 2026-03-09');
});
