const test = require('node:test');
const assert = require('node:assert');
const { createStore, dayString, filterTasks, isOverdue, ownerSummary, sortTasks, summary } = require('../lib/tasks');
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

test('a due date is optional and must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
  assert.strictEqual(store.list().length, 2);
});

test('only an open task past its due date is overdue', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, today), false);
  assert.ok(dayString(-1) < dayString() && dayString() < dayString(1));
});

test('an edit changes the given fields and keeps the others', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' b ', owner: 'Omar', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Omar', priority: 5, due: '2026-03-10', done: true }]);
  assert.strictEqual(store.update(1, { due: '' }).due, '');
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('an edit that is not valid changes nothing', () => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const before = structuredClone(store.list());
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { owner: 'Omar', priority: '9' }), /1 to 5/);
  assert.throws(() => store.update(1, { owner: 'Omar', due: '2026-02-30' }), /real date/);
  assert.deepStrictEqual(store.list(), before);
});

test('a deleted task can be restored once, with its details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-03-10', done: true }, { title: 'b' }]);
  const before = structuredClone(sortTasks(store.list()));
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
});

test('the search and the owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay taxes', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay taxes']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority first, and each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-09' }, { title: 'water plants', priority: 1, due: '2026-03-01' },
    { title: 'call back', priority: 4, due: '2026-03-10' }, { title: 'old', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- pay rent (Dana), due 2026-03-09\n- water plants, due 2026-03-01\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});

test('tasks sort by due date, owner or priority, with empty values and done tasks last', () => {
  const tasks = createStore([
    { title: 'none', priority: 5 }, { title: 'later', owner: 'omar', priority: 1, due: '2026-04-01' },
    { title: 'soon', owner: 'Dana', priority: 2, due: '2026-03-01' }, { title: 'soon, higher', owner: 'Dana', priority: 4, due: '2026-03-01' },
    { title: 'done', owner: 'Al', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['soon, higher', 'soon', 'later', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['soon, higher', 'soon', 'later', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), ['none', 'soon, higher', 'soon', 'later', 'done']);
  assert.deepStrictEqual(sortTasks(tasks), sortTasks(tasks, 'priority'));
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  const store = createStore([
    { title: 'a' }, { title: 'b', owner: 'Omar', due: '2026-03-09' }, { title: 'c', owner: 'Dana', due: '2026-03-10' },
    { title: 'd', owner: 'Omar' }, { title: 'e', owner: 'Omar', due: '2026-03-01', done: true },
  ]);
  const count = () => ownerSummary(store.list(), '2026-03-10');
  assert.deepStrictEqual(count(), [
    { owner: 'Dana', open: 1, done: 0, overdue: 0 }, { owner: 'Omar', open: 2, done: 1, overdue: 1 }, { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  store.toggle(2);
  assert.deepStrictEqual(count()[1], { owner: 'Omar', open: 1, done: 2, overdue: 0 });
  assert.deepStrictEqual(ownerSummary([]), []);
});
