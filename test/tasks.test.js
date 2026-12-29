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
});

test('a task is overdue from the day after its due date, unless it is done', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 0, 5)), '2026-01-05');
});

test('a due date must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
  assert.throws(() => store.add({ title: 'a', due: '2026-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'a', due: 'soon' }), /real date/);
});

test('editing changes the given fields, and a refused edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-09', done: true }]);
  store.update(1, { title: ' new ', owner: 'Omar', priority: '5' });
  const edited = { id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2026-03-09', done: true };
  assert.deepStrictEqual(store.list(), [edited]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /Priority/);
  assert.deepStrictEqual(store.list(), [edited]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', due: '2026-03-09', done: true }, { title: 'b' }]);
  const before = store.list().map((task) => ({ ...task }));
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(store.list().sort((a, b) => a.id - b.id), before);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
});

test('the digest lists overdue tasks of any priority first, each task once', () => {
  const store = createStore([
    { title: 'urgent late', owner: 'Dana', priority: 5, due: '2026-03-09' }, { title: 'low late', priority: 1, due: '2026-03-01' },
    { title: 'urgent today', priority: 5, due: '2026-03-10' }, { title: 'done late', priority: 5, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- low late, due 1 Mar 2026\n- urgent late (Dana), due 9 Mar 2026\n\nNeeds attention:\n- urgent today');
  assert.strictEqual(digest([], '2026-03-10'), 'Nothing urgent today.');
});

test('sorting by due date or owner puts empty values after the rest and done tasks last', () => {
  const tasks = createStore([
    { title: 'no date', owner: 'Omar', priority: 5 }, { title: 'later', priority: 5, due: '2026-05-01' },
    { title: 'sooner', owner: 'Omar', priority: 1, due: '2026-04-01' }, { title: 'sooner, urgent', owner: 'Dana', priority: 5, due: '2026-04-01' },
    { title: 'done', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['sooner, urgent', 'sooner', 'later', 'no date', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['sooner, urgent', 'no date', 'sooner', 'later', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), titles(sortTasks(tasks)));
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const tasks = createStore([
    { title: 'nobody' }, { title: 'late', owner: 'Omar', due: '2026-03-09' }, { title: 'today', owner: 'Omar', due: '2026-03-10' },
    { title: 'late but done', owner: 'Omar', due: '2026-03-01', done: true }, { title: 'done', owner: 'Dana', done: true },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-03-10'), [
    { owner: 'Dana', open: 0, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
