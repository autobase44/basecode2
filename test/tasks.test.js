const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, filterTasks, owners, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

// 1. Done count
test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

// 2. Due dates
test('a task can have a due date, and a bad date is refused', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'b' }).due, '');
  assert.throws(() => store.add({ title: 'c', due: '31/12/2026' }), /YYYY-MM-DD/);
  assert.throws(() => store.add({ title: 'd', due: '2026-02-30' }), /YYYY-MM-DD/);
});

test('only open tasks due before today are overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, TODAY), true);
  assert.strictEqual(isOverdue({ due: TODAY, done: false }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, TODAY), false);
});

// 3. Editing
test('a task title, owner, priority and due date can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const [task] = store.list();
  store.update(task.id, { title: ' new ', owner: 'Omar', priority: 5, due: '2027-01-02' });
  assert.deepStrictEqual(store.list()[0], { id: task.id, title: 'new', owner: 'Omar', priority: 5, due: '2027-01-02', done: false });
});

test('an invalid edit changes nothing', () => {
  const store = createStore([{ title: 'keep', owner: 'Dana', priority: 3 }]);
  const [task] = store.list();
  assert.throws(() => store.update(task.id, { title: 'changed', priority: 9 }), /Priority/);
  assert.throws(() => store.update(task.id, { title: '' }), /needs a title/);
  assert.strictEqual(store.list()[0].title, 'keep');
  assert.strictEqual(store.update(999, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with its id', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  const [first] = store.list();
  assert.strictEqual(store.remove(first.id).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.removed(first.id).title, 'a');
  assert.strictEqual(store.restore(first.id).id, first.id);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.removed(first.id), null);
  assert.strictEqual(store.restore(first.id), null);
  assert.strictEqual(store.remove(999), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' }, { title: 'Order chairs', owner: '' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the' })), ['Renew the domain', 'Update the price list', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  assert.strictEqual(filterTasks(tasks, {}).length, 4);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list(), TODAY), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

// 6. Overdue in the digest
test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'file taxes', priority: 1, due: '2026-12-24' },
    { title: 'call back', priority: 4, due: '2026-12-30' },
    { title: 'old and done', priority: 5, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana, due 2026-12-20)\n- file taxes (due 2026-12-24)\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([], TODAY), 'Nothing urgent today.');
});
