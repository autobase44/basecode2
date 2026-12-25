const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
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

test('the summary counts only finished tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), TODAY), { total: 3, done: 1, open: 2, overdue: 0 });
  store.toggle(1);
  assert.strictEqual(summary(store.list(), TODAY).done, 2);
});

test('a due date is optional and must be a real YYYY-MM-DD date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.strictEqual(store.add({ title: 'dated', due: '2026-12-31' }).due, '2026-12-31');
  assert.throws(() => store.add({ title: 'bad', due: '31/12/2026' }), /YYYY-MM-DD/);
  assert.throws(() => store.add({ title: 'bad', due: '2026-02-30' }), /YYYY-MM-DD/);
});

test('an open task past its due date is overdue; done, undated or future tasks are not', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, TODAY), true);
  assert.strictEqual(isOverdue({ due: '2026-12-25', done: false }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, TODAY), false);
  const store = createStore([{ title: 'late', due: '2026-12-01' }, { title: 'later', due: '2027-01-01' }]);
  assert.strictEqual(summary(store.list(), TODAY).overdue, 1);
});

test('a task title, owner and priority can be edited, with the same validation as adding', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ title: task.title, owner: task.owner, priority: task.priority }, { title: 'new', owner: 'Lee', priority: 5 });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, keeping its id and fields', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Omar', priority: 4 }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.deletedTask(2).title, 'drop');
  assert.deepStrictEqual(store.restore(2), { id: 2, title: 'drop', owner: 'Omar', priority: 4, due: '', done: false });
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['drop', 'keep']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and the owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), titles(tasks));
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the', owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'omar' })), ['Reply to the supplier']);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list(), TODAY), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the digest lists overdue tasks first, with owner and due date, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'water plants', priority: 2, due: '2026-12-01' },
    { title: 'call back', priority: 4, due: '2027-01-02' },
    { title: 'old and done', priority: 5, due: '2026-11-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana, due 2026-12-20)\n- water plants (due 2026-12-01)\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'quiet', priority: 2 }]).list(), TODAY), 'Nothing urgent today.');
});
