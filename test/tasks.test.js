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

test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

test('a due date is optional and must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-29', '2026-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
});

test('only an open task past its due date is overdue', () => {
  const day = '2026-05-10';
  assert.strictEqual(isOverdue({ done: false, due: '2026-05-09' }, day), true);
  assert.strictEqual(isOverdue({ done: false, due: '2026-05-10' }, day), false);
  assert.strictEqual(isOverdue({ done: false, due: '2026-05-11' }, day), false);
  assert.strictEqual(isOverdue({ done: true, due: '2026-05-09' }, day), false);
  assert.strictEqual(isOverdue({ done: false, due: '' }, day), false);
  assert.strictEqual(today(new Date(2026, 0, 5)), '2026-01-05');
});

test('an edit changes the given fields, and an invalid one changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-05-10' }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-05-10', done: false };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { owner: 'Omar', priority: '9' }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged and in its old place', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', owner: 'Lee', due: '2026-05-10' }, { title: 'c' }]);
  const before = sortTasks(store.list());
  store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['a', 'c']);
  assert.strictEqual(store.remove(2), null);
  assert.strictEqual(store.deleted(2).title, 'b');
  store.restore(2);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.deleted(2), null);
  assert.strictEqual(store.restore(2), null);
});

test('search and owner narrow the list together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority first, each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-05-08' },
    { title: 'water plants', priority: 1, due: '2026-05-02' },
    { title: 'call back', priority: 4, due: '2026-05-10' },
    { title: 'old and done', priority: 5, due: '2026-05-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-05-10'),
    'Overdue:\n- water plants, due 2 May 2026\n- pay rent (Dana), due 8 May 2026\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});

test('tasks sort by due date or owner, with missing values after the rest and done tasks last', () => {
  const tasks = createStore([
    { title: 'no date', owner: 'omar', priority: 5 },
    { title: 'later', owner: 'Dana', priority: 1, due: '2026-06-01' },
    { title: 'sooner', priority: 2, due: '2026-05-01' },
    { title: 'same day, urgent', owner: 'Dana', priority: 5, due: '2026-06-01' },
    { title: 'done', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['sooner', 'same day, urgent', 'later', 'no date', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['same day, urgent', 'later', 'no date', 'sooner', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), titles(sortTasks(tasks)));
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  const tasks = createStore([
    { title: 'a', due: '2026-05-01' },
    { title: 'b', owner: 'Omar', due: '2026-05-10' },
    { title: 'c', owner: 'Dana', due: '2026-05-09' },
    { title: 'd', owner: 'Dana', due: '2026-05-01', done: true },
    { title: 'e', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-05-10'), [
    { owner: 'Dana', open: 2, done: 1, overdue: 1 },
    { owner: 'Omar', open: 1, done: 0, overdue: 0 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
