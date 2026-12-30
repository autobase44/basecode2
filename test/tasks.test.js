const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, daysOpen, openLabel } = require('../lib/tasks');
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

test('a task counts the whole days it has been open', () => {
  const task = createStore([{ title: 'reply', createdAt: '2026-01-01T00:00:00.000Z' }]).list()[0];
  assert.strictEqual(daysOpen(task, Date.UTC(2026, 0, 4, 5)), 3);
});

test('a new task is opened today', () => {
  const task = createStore().add({ title: 'fresh' });
  assert.strictEqual(daysOpen(task), 0);
});

test('the day count reads naturally', () => {
  assert.strictEqual(openLabel(0), 'today');
  assert.strictEqual(openLabel(1), '1 day');
  assert.strictEqual(openLabel(12), '12 days');
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
