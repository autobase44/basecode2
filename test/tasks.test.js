const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, ownerSummary, today, isOverdue, filterTasks } = require('../lib/tasks');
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
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.strictEqual(store.add({ title: 'leap day', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) assert.throws(() => store.add({ title: 'x', due }), /real date/);
  assert.strictEqual(store.list().length, 2);
});

test('an open task is overdue the day after its due date', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 2, 5)), '2026-03-05');
});

test('editing changes the given fields only, and a refused edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-09', done: true }]);
  store.update(1, { title: ' new ', owner: 'Omar', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2026-03-09', done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /1 to 5/);
  store.update(1, { id: 7, done: false });
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged and in its old place', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', done: false }, { title: 'b' }]);
  const before = sortTasks(store.list());
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.toggle(1), null);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner narrow the list together', () => {
  const store = createStore([
    { title: 'Update prices', owner: 'Dana' }, { title: 'Update site', owner: 'Omar' }, { title: 'Pay rent', owner: 'Dana' },
  ]);
  const found = (filter) => titles(filterTasks(store.list(), filter));
  assert.deepStrictEqual(found({ q: ' UPDATE ' }), ['Update prices', 'Update site']);
  assert.deepStrictEqual(found({ owner: 'Dana' }), ['Update prices', 'Pay rent']);
  assert.deepStrictEqual(found({ q: 'update', owner: 'Dana' }), ['Update prices']);
  assert.strictEqual(found({}).length, 3);
});

test('the digest lists overdue tasks of any priority first, each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' }, { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'call back', priority: 4, due: '2026-03-10' }, { title: 'old', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- pay rent (Dana), due 2026-03-01\n- water plants, due 2026-03-09\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([], '2026-03-10'), 'Nothing urgent today.');
});

test('tasks sort by due date or owner, empty values after the others and done tasks last', () => {
  const store = createStore([
    { title: 'none', priority: 5 }, { title: 'late', owner: 'Omar', due: '2026-05-01' }, { title: 'soon low', owner: 'Dana', priority: 1, due: '2026-04-01' },
    { title: 'soon high', owner: 'omar', priority: 4, due: '2026-04-01' }, { title: 'done', owner: 'Abe', due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon high', 'soon low', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['soon low', 'soon high', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'priority')), ['none', 'soon high', 'late', 'soon low', 'done']);
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const store = createStore([
    { title: 'a', due: '2026-03-09' }, { title: 'b', owner: 'Omar', due: '2026-03-09' }, { title: 'c', owner: 'Omar', due: '2026-03-10' },
    { title: 'd', owner: 'Omar', due: '2026-03-09', done: true }, { title: 'e', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(ownerSummary(store.list(), '2026-03-10'), [
    { owner: 'Dana', open: 1, done: 0, overdue: 0 }, { owner: 'Omar', open: 2, done: 1, overdue: 1 }, { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
