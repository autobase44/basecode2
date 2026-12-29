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

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('a task is overdue from the day after its due date, unless it is done', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 2, 9)), '2026-03-09');
});

test('a due date must be a real date', () => {
  for (const due of ['soon', '2026-02-30', '2026-13-01']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
});

test('editing changes the given fields, and a refused edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-03-10', done: true }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /Priority/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', done: true }, { title: 'b' }]);
  const before = store.list();
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  store.restore(1);
  assert.deepStrictEqual(store.list().sort((a, b) => a.id - b.id), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
});

test('the digest lists overdue tasks of any priority once, and no done ones', () => {
  const store = createStore([
    { title: 'late', owner: 'Lee', priority: 1, due: '2026-03-09' }, { title: 'late and urgent', priority: 5, due: '2026-03-08' },
    { title: 'finished', due: '2026-03-01', done: true }, { title: 'urgent', priority: 4, due: '2026-03-10' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- late and urgent, due 2026-03-08\n- late (Lee), due 2026-03-09\n\nNeeds attention:\n- urgent');
});

test('sorting by due date or owner puts empty values after the others and done tasks last', () => {
  const tasks = createStore([
    { title: 'none', priority: 5 }, { title: 'later', owner: 'omar', due: '2026-03-10' },
    { title: 'finished', owner: 'Abe', due: '2026-01-01', done: true }, { title: 'sooner', owner: 'Zoe', due: '2026-03-09' },
    { title: 'sooner, urgent', owner: 'Dana', priority: 5, due: '2026-03-09' },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['sooner, urgent', 'sooner', 'later', 'none', 'finished']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['sooner, urgent', 'later', 'sooner', 'none', 'finished']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), ['none', 'sooner, urgent', 'later', 'sooner', 'finished']);
});

test('the owner summary counts open, done and overdue tasks per owner', () => {
  const tasks = createStore([
    { title: 'a', due: '2026-03-01' }, { title: 'b', owner: 'Omar', due: '2026-03-10' },
    { title: 'c', owner: 'Dana', due: '2026-03-09' }, { title: 'd', owner: 'Dana' },
    { title: 'e', owner: 'Dana', due: '2026-03-01', done: true },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-03-10'), [
    { owner: 'Dana', open: 2, done: 1, overdue: 1 },
    { owner: 'Omar', open: 1, done: 0, overdue: 0 },
    { owner: '', open: 1, done: 0, overdue: 1 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
