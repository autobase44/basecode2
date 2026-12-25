const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, filterTasks, owners, isOverdue, summary } = require('../lib/tasks');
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
test('the summary counts only the finished tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), TODAY), { total: 3, done: 1, open: 2, overdue: 0 });
  store.toggle(1);
  assert.strictEqual(summary(store.list(), TODAY).done, 2);
});

// 2. Due dates
test('a task can have a due date and is overdue only when open and past it', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'today', due: TODAY }, { title: 'later', due: '2027-01-05' },
    { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  assert.strictEqual(store.get(1).due, '2026-12-20');
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, TODAY))), ['late']);
  assert.strictEqual(summary(store.list(), TODAY).overdue, 1);
});

test('a due date must be YYYY-MM-DD', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '25/12/2026' }), /YYYY-MM-DD/);
});

// 3. Editing
test('a task title, owner, priority and due date can be edited', () => {
  const store = createStore([{ title: 'draft', owner: 'Dana', priority: 3 }]);
  store.update(1, { title: ' final ', owner: 'Omar', priority: 5, due: '2027-01-01' });
  assert.deepStrictEqual(store.get(1), { id: 1, title: 'final', owner: 'Omar', priority: 5, due: '2027-01-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.get(1).title, 'final');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with its id and fields', () => {
  const store = createStore([{ title: 'keep' }, { title: 'oops', owner: 'Lee', priority: 4 }]);
  const removed = store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.trashed(2), removed);
  assert.deepStrictEqual(store.restore(2), { id: 2, title: 'oops', owner: 'Lee', priority: 4, due: '', done: false });
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['oops', 'keep']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
    { title: 'Update the price list', owner: 'Dana' }, { title: 'Call Dana', owner: 'Dana' },
  ]);
  const tasks = store.list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), ['Renew the domain', 'Reply to the supplier', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list', 'Call Dana']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the', owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

// 6. Digest
test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list(), TODAY), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the digest lists overdue tasks first, once each', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' }, { title: 'water plants', priority: 2, due: '2026-12-24' },
    { title: 'call back', priority: 4 }, { title: 'old and done', due: '2026-01-01', done: true }, { title: 'later', due: '2027-01-01' },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana), due 2026-12-20\n- water plants, due 2026-12-24\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'chill', priority: 1 }]).list(), TODAY), 'Nothing urgent today.');
});
