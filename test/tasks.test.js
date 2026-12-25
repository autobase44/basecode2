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
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
});

// 2. Due dates
test('a task keeps its due date and rejects a malformed one', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'b' }).due, '');
  assert.throws(() => store.add({ title: 'c', due: '31/12/2026' }), /YYYY-MM-DD/);
  assert.throws(() => store.add({ title: 'c', due: '2026-13-45' }), /YYYY-MM-DD/);
});

test('only an open task with a past due date is overdue', () => {
  const on = '2026-12-25';
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, on), true);
  assert.strictEqual(isOverdue({ due: '2026-12-25', done: false }, on), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, on), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, on), false);
});

// 3. Editing
test('update changes the title, owner and priority and validates them', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ title: task.title, owner: task.owner, priority: task.priority }, { title: 'new', owner: 'Lee', priority: 5 });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.get(1).title, 'new', 'a rejected edit leaves the task unchanged');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with the same id and place', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }, { title: 'c' }]);
  assert.strictEqual(store.remove(2).title, 'b');
  assert.deepStrictEqual(titles(store.list()), ['a', 'c']);
  assert.strictEqual(store.deleted(2).title, 'b');
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b', 'c']);
  assert.strictEqual(store.restore(2), null, 'a task is restored only once');
  assert.strictEqual(store.remove(99), null);
});

// 5. Search and owner filter
test('search and owner filter apply together', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), ['Renew the domain', 'Update the price list', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

// 6. Digest
test('the digest lists overdue tasks first, then other urgent ones', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'water plants', priority: 1, due: '2026-12-24' },
    { title: 'call back', priority: 4 },
    { title: 'filed', priority: 1, due: '2026-12-01', done: true },
    { title: 'later', priority: 1, due: '2026-12-30' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-12-25'),
    'Overdue:\n- pay rent (Dana), due 2026-12-20\n- water plants, due 2026-12-24\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'late', priority: 1, due: '2026-12-01' }]).list(), '2026-12-25'),
    'Overdue:\n- late, due 2026-12-01');
  assert.strictEqual(digest([], '2026-12-25'), 'Nothing urgent today.');
});
