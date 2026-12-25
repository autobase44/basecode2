const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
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

// 1. Done count
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

// 2. Due dates
test('a task keeps its due date and is overdue only when open and past due', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'later', due: '2026-12-30' },
    { title: 'late but done', due: '2026-12-20', done: true }, { title: 'today', due: '2026-12-25' }, { title: 'no date' },
  ]);
  assert.strictEqual(store.list()[0].due, '2026-12-20');
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, '2026-12-25'))), ['late']);
});

test('a due date must be YYYY-MM-DD', () => {
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
});

// 3. Editing
test('a task can be edited and keeps its done state', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: true });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with its id and details', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Omar', priority: 4, due: '2026-12-01' }]);
  const dropped = store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.deleted(2), dropped);
  assert.deepStrictEqual(store.restore(2), { id: 2, title: 'drop', owner: 'Omar', priority: 4, due: '2026-12-01', done: false });
  assert.deepStrictEqual(titles(store.list()), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
    { title: 'Pay invoices', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), ['Renew the domain', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Pay invoices']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the', owner: 'Dana' })), ['Renew the domain']);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

// 6. Digest
test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' }, { title: 'call back', priority: 4 },
    { title: 'water plants', priority: 1, due: '2026-12-24' }, { title: 'done late', due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-12-25'),
    'Overdue:\n- pay rent (Dana, due 2026-12-20)\n- water plants (due 2026-12-24)\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'x', priority: 1 }]).list(), '2026-12-25'), 'Nothing urgent today.');
});
