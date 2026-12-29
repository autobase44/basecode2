const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today } = require('../lib/tasks');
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
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('a due date is optional and must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'soon']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
});

test('an open task is overdue from the day after its due date', () => {
  const day = '2026-05-10';
  assert.strictEqual(isOverdue({ due: '2026-05-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-05-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-05-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 4, 9, 23, 59)), '2026-05-09');
});

test('an update changes the given fields, and a rejected one changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-05-10', done: true }]);
  store.update(1, { title: ' new ', owner: 'Omar', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2026-05-10', done: true };
  assert.deepStrictEqual({ ...store.list()[0] }, expected);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { owner: 'Lee', priority: '9' }), /1 to 5/);
  assert.deepStrictEqual({ ...store.list()[0] }, expected);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', owner: 'Dana', priority: 4, due: '2026-05-10', done: true }]);
  const before = { ...store.list()[1] };
  store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['a']);
  assert.strictEqual(store.remove(2), null);
  assert.deepStrictEqual({ ...store.restore(2) }, before);
  assert.deepStrictEqual(titles(store.list()), ['a', 'b']);
  assert.strictEqual(store.restore(2), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest includes overdue tasks of any priority', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-05-01' }, { title: 'call back', priority: 4, due: '2026-05-10' },
    { title: 'water plants', priority: 1, due: '2026-05-09' }, { title: 'later', priority: 2, due: '2026-05-11' },
    { title: 'finished', priority: 2, due: '2026-05-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-05-10'),
    'Needs attention:\n- pay rent (Dana), overdue since 2026-05-01\n- call back\n- water plants, overdue since 2026-05-09');
});

test('tasks sort by due date, owner or priority, with empty values and done tasks last', () => {
  const tasks = createStore([
    { title: 'none', priority: 5 }, { title: 'late', owner: 'omar', priority: 1, due: '2026-05-20' },
    { title: 'early', owner: 'Dana', priority: 2, due: '2026-05-10' }, { title: 'early urgent', owner: 'Lee', priority: 5, due: '2026-05-10' },
    { title: 'done', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['early urgent', 'early', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['early', 'early urgent', 'late', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), ['none', 'early urgent', 'early', 'late', 'done']);
  assert.deepStrictEqual(sortTasks(tasks), sortTasks(tasks, 'priority'));
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const tasks = createStore([
    { title: 'a' }, { title: 'b', owner: 'Omar', due: '2026-05-09' }, { title: 'c', owner: 'Omar', due: '2026-05-10' },
    { title: 'd', owner: 'Omar', due: '2026-05-01', done: true }, { title: 'e', owner: 'Dana', done: true },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-05-10'), [
    { owner: 'Dana', open: 0, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
