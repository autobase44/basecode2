const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, listOwners, ownerSummary, sortTasks, summary, today } = require('../lib/tasks');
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

test('a due date is optional and must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2024-02-29' }).due, '2024-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
});

test('only open tasks past their due date are overdue', () => {
  const date = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, date), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, date), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, date), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, date), false);
  assert.strictEqual(today(new Date(2026, 2, 9, 23, 59)), '2026-03-09');
});

test('editing changes the given fields and refuses bad ones without changing anything', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-09' }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-09', done: false };
  assert.deepStrictEqual(store.find(1), expected);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /1 to 5/);
  assert.deepStrictEqual(store.find(1), expected);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged and in its old place', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', due: '2026-03-09', done: true }, { title: 'b', done: true }]);
  const before = { ...store.find(1) };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  assert.deepStrictEqual(store.restore(1), before);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner filter work alone and together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' }, { title: 'Rest' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call bank']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 4);
  assert.deepStrictEqual(listOwners(tasks), ['Dana', 'Omar']);
});

test('the digest adds overdue tasks of any priority, each once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'due today', priority: 2, due: '2026-03-10' },
    { title: 'finished', priority: 2, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Needs attention:\n- pay rent (Dana) - overdue, was due 2026-03-01\n- water plants - overdue, was due 2026-03-09');
  assert.strictEqual(digest([], '2026-03-10'), 'Nothing urgent or overdue today.');
});

test('tasks sort by due date or owner, with empty ones last and done ones at the bottom', () => {
  const tasks = createStore([
    { title: 'none', priority: 5 },
    { title: 'late', owner: 'omar', priority: 1, due: '2026-03-20' },
    { title: 'early', owner: 'Dana', priority: 1, due: '2026-03-01' },
    { title: 'early urgent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'done', owner: 'Ann', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['early urgent', 'early', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['early urgent', 'early', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), ['none', 'early urgent', 'late', 'early', 'done']);
  assert.deepStrictEqual(sortTasks(tasks), sortTasks(tasks, 'priority'));
});

test('owners sort A to Z whatever their case', () => {
  const tasks = createStore([{ title: '1', owner: 'Zoe' }, { title: '2' }, { title: '3', owner: 'bob' }, { title: '4', owner: 'Ann' }]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['4', '3', '1', '2']);
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const date = '2026-03-10';
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Omar', due: '2026-03-01' }, { title: 'Pay tax', owner: 'Omar', due: '2026-03-10' },
    { title: 'Pay fine', owner: 'Omar', due: '2026-03-01', done: true }, { title: 'Rest' }, { title: 'Call', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, date), [
    { owner: 'Dana', open: 1, done: 0, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([], date), []);
});
