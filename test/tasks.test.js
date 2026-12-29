const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary } = require('../lib/tasks');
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
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('a task is overdue only when it is open and its due date has passed', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-11', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, today), false);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
  assert.strictEqual(store.list().length, 2);
});

test('an edit changes the given fields and keeps the rest', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' new ', owner: ' Omar ', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2026-03-10', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('an invalid edit leaves the task unchanged', () => {
  const store = createStore([{ title: 'old', owner: 'Dana' }]);
  const before = structuredClone(store.list());
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'x', priority: '9' }), /Priority/);
  assert.throws(() => store.update(1, { title: 'x', due: '2026-02-30' }), /real date/);
  assert.deepStrictEqual(store.list(), before);
});

test('a deleted task can be restored once, with all its details', () => {
  const store = createStore([{ title: 'a', owner: 'Lee', priority: 4, due: '2026-03-10', done: true }, { title: 'b' }]);
  const before = structuredClone(sortTasks(store.list()));
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner narrow the list together', () => {
  const { list } = createStore([
    { title: 'Send invoice', owner: 'Dana' }, { title: 'Pay INVOICE', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: ' invoice ' })), ['Send invoice', 'Pay INVOICE']);
  assert.deepStrictEqual(titles(filterTasks(list(), { owner: 'Dana' })), ['Send invoice', 'Call bank']);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: 'invoice', owner: 'Dana' })), ['Send invoice']);
  assert.strictEqual(filterTasks(list(), {}).length, 3);
});

test('the digest includes open overdue tasks of any priority, once each', () => {
  const store = createStore([
    { title: 'both', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'late', priority: 1, due: '2026-03-09' },
    { title: 'due today', priority: 1, due: '2026-03-10' },
    { title: 'late but done', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Needs attention:\n- both (Dana), overdue since 2026-03-01\n- late, overdue since 2026-03-09');
});

test('sorting by due date or owner puts empty values after the rest and done tasks last', () => {
  const store = createStore([
    { title: 'no details', priority: 5 },
    { title: 'later', owner: 'omar', priority: 5, due: '2026-04-01' },
    { title: 'soon, low', owner: 'Lee', priority: 1, due: '2026-03-01' },
    { title: 'soon, high', owner: 'Dana', priority: 4, due: '2026-03-01' },
    { title: 'done', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon, high', 'soon, low', 'later', 'no details', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['soon, high', 'soon, low', 'later', 'no details', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'priority')), titles(sortTasks(store.list())));
});

test('tasks of the same owner stay in priority order', () => {
  const store = createStore([{ title: 'low', owner: 'Dana', priority: 1 }, { title: 'Lee', owner: 'Lee', priority: 5 }, { title: 'high', owner: 'Dana', priority: 4 }]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['high', 'low', 'Lee']);
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const store = createStore([
    { title: 'nobody' },
    { title: 'late', owner: 'Omar', due: '2026-03-09' },
    { title: 'today', owner: 'Omar', due: '2026-03-10' },
    { title: 'late but done', owner: 'Omar', due: '2026-03-01', done: true },
    { title: 'plain', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(ownerSummary(store.list(), '2026-03-10'), [
    { owner: 'Dana', open: 1, done: 0, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
