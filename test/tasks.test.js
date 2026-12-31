const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, ageLabel } = require('../lib/tasks');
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

test('a task reports how many days it has been open', () => {
  const now = Date.parse('2026-01-10T12:00:00Z');
  assert.strictEqual(ageLabel({ createdAt: '2026-01-07T12:00:00Z' }, now), '3 days');
  assert.strictEqual(ageLabel({ createdAt: '2026-01-09T12:00:00Z' }, now), '1 day');
  assert.strictEqual(ageLabel({ createdAt: '2026-01-10T09:00:00Z' }, now), 'today');
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
