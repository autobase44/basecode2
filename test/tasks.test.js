const test = require('node:test');
const assert = require('node:assert');
const {
  createStore, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today,
} = require('../lib/tasks');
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

test('a due date must be a real date, and can be left out', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2024-02-29' }).due, '2024-02-29');
  assert.strictEqual(store.add({ title: 'b' }).due, '');
  for (const due of ['2025-02-29', '2025-13-01', 'tomorrow']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
});

test('an open task is overdue from the day after its due date', () => {
  const task = { due: '2025-06-10', done: false };
  assert.strictEqual(isOverdue(task, '2025-06-10'), false);
  assert.strictEqual(isOverdue(task, '2025-06-11'), true);
  assert.strictEqual(isOverdue({ ...task, done: true }, '2025-06-11'), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, '2025-06-11'), false);
  assert.strictEqual(today(new Date(2025, 0, 5)), '2025-01-05');
});

test('an edit changes the fields, and a rejected edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', done: true }]);
  const edited = {
    id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2025-06-10', done: true,
  };
  store.update(1, { title: ' new ', owner: ' Lee ', priority: '5', due: '2025-06-10' });
  assert.deepStrictEqual(store.list(), [edited]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { title: 'x', priority: 9 }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [edited]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, with all its details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2025-06-10', done: true }, { title: 'b' }]);
  const before = store.list().map((task) => ({ ...task }));
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  store.restore(1);
  assert.deepStrictEqual(store.list().sort((a, b) => a.id - b.id), before);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and owner narrow the list together', () => {
  const { list } = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(list(), { owner: 'Dana' })), ['Pay rent', 'Call']);
  assert.deepStrictEqual(titles(filterTasks(list(), { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(list()).length, 3);
});

test('the digest lists overdue tasks of any priority once, before the urgent ones', () => {
  const { list } = createStore([
    { title: 'late', owner: 'Lee', priority: 1, due: '2025-06-09' },
    { title: 'late and urgent', priority: 5, due: '2025-06-01' },
    { title: 'late but done', priority: 5, due: '2025-06-01', done: true },
    { title: 'due today', priority: 4, due: '2025-06-10' },
  ]);
  assert.strictEqual(
    digest(list(), '2025-06-10'),
    'Overdue:\n- late and urgent, due 2025-06-01\n- late (Lee), due 2025-06-09\n\nNeeds attention:\n- due today',
  );
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});

test('sorting by due date, owner or priority puts blanks after the rest and done tasks last', () => {
  const { list } = createStore([
    { title: 'none', priority: 5 },
    { title: 'late Omar', owner: 'Omar', priority: 1, due: '2025-06-20' },
    { title: 'soon Dana', owner: 'Dana', priority: 2, due: '2025-06-10' },
    { title: 'urgent Dana', owner: 'Dana', priority: 4, due: '2025-06-20' },
    { title: 'done', owner: 'Abe', priority: 5, due: '2025-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(list(), 'due')), ['soon Dana', 'urgent Dana', 'late Omar', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(list(), 'owner')), ['urgent Dana', 'soon Dana', 'late Omar', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(list(), 'priority')), ['none', 'urgent Dana', 'soon Dana', 'late Omar', 'done']);
});

test('the owner summary counts open, done and overdue tasks, with unowned tasks last', () => {
  const { list } = createStore([
    { title: 'a' },
    { title: 'b', owner: 'Omar', due: '2025-06-09' },
    { title: 'c', owner: 'Omar', due: '2025-06-10' },
    { title: 'd', owner: 'Omar', due: '2025-06-01', done: true },
    { title: 'e', owner: 'Dana', done: true },
  ]);
  assert.deepStrictEqual(ownerSummary(list(), '2025-06-10'), [
    { owner: 'Dana', open: 0, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
