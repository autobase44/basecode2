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

test('a task is overdue only after its due date and while it is open', () => {
  const day = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
  assert.strictEqual(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('a due date must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'leap', due: '2028-02-29' }).due, '2028-02-29');
  ['2026-02-30', '2026-13-01', 'soon'].forEach((due) => assert.throws(() => store.add({ title: 'x', due }), /real date/));
});

test('editing changes the fields given and keeps the rest', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-01-01', done: true }]);
  store.update(1, { title: ' new ', owner: 'Omar', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2026-01-01', done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('a rejected edit leaves the task unchanged', () => {
  const store = createStore([{ title: 'keep', owner: 'Dana' }]);
  const before = structuredClone(store.list());
  [{ title: ' ' }, { priority: 9 }, { owner: 'Lee', due: '2026-02-30' }].forEach((change) => assert.throws(() => store.update(1, change)));
  assert.deepStrictEqual(store.list(), before);
});

test('a deleted task can be restored once, with the same details', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: '2026-01-01', done: true }, { title: 'b' }]);
  const before = structuredClone(sortTasks(store.list()));
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(sortTasks(store.list()), before);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner narrow the list together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority once, oldest first', () => {
  const store = createStore([
    { title: 'late', owner: 'Dana', priority: 5, due: '2026-03-09' }, { title: 'later', priority: 1, due: '2026-03-01' },
    { title: 'finished', due: '2026-03-01', done: true }, { title: 'due today', priority: 4, due: '2026-03-10' },
  ]);
  assert.strictEqual(
    digest(store.list(), '2026-03-10'),
    'Overdue:\n- later, due 2026-03-01\n- late (Dana), due 2026-03-09\n\nNeeds attention:\n- due today',
  );
  assert.strictEqual(digest([]), 'Nothing urgent today.');
});

test('tasks sort by due date or owner, with empty ones after and done tasks last', () => {
  const tasks = createStore([
    { title: 'none', priority: 5 }, { title: 'may', owner: 'omar', due: '2026-05-01', priority: 1 },
    { title: 'done', owner: 'Abe', due: '2026-01-01', done: true }, { title: 'april', owner: 'Omar', due: '2026-04-01', priority: 2 },
    { title: 'may high', owner: 'Dana', due: '2026-05-01', priority: 4 },
  ]).list();
  assert.deepStrictEqual(titles(sortTasks(tasks, 'due')), ['april', 'may high', 'may', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'owner')), ['may high', 'april', 'may', 'none', 'done']);
  assert.deepStrictEqual(titles(sortTasks(tasks, 'priority')), ['none', 'may high', 'april', 'may', 'done']);
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  const tasks = createStore([
    { title: 'a' }, { title: 'b', owner: 'Omar', due: '2026-03-09' }, { title: 'c', owner: 'Omar', due: '2026-03-10' },
    { title: 'd', owner: 'Omar', due: '2026-03-01', done: true }, { title: 'e', owner: 'Dana', done: true },
  ]).list();
  assert.deepStrictEqual(ownerSummary(tasks, '2026-03-10'), [
    { owner: 'Dana', open: 0, done: 1, overdue: 0 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
  assert.deepStrictEqual(ownerSummary([]), []);
});
