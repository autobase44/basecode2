const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('inside one priority the soonest due date comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 },
    { title: 'later', priority: 3, due: '2026-07-20' },
    { title: 'sooner', priority: 3, due: '2026-07-01' },
    { title: 'more urgent', priority: 5, due: '2026-12-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['more urgent', 'sooner', 'later', 'undated']);
});

test('a task keeps the due date it was given', () => {
  const task = createStore().add({ title: 'file taxes', due: '2026-04-15' });
  assert.strictEqual(task.due, '2026-04-15');
  assert.strictEqual(createStore().add({ title: 'someday' }).due, null);
  assert.throws(() => createStore().add({ title: 'bad date', due: '15/04/2026' }), /Due date must be a date/);
});

test('an open task is overdue only once its due date has passed', () => {
  const today = '2026-04-15';
  assert.strictEqual(isOverdue({ due: '2026-04-14' }, today), true);
  assert.strictEqual(isOverdue({ due: today }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-04-16' }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-04-14', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: null }, today), false);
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
