const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, daysOpen, openLabel, DAY_MS } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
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
  const now = Date.UTC(2026, 0, 10, 12);
  assert.strictEqual(openLabel({ createdAt: now - 3 * DAY_MS }, now), '3 days');
  assert.strictEqual(openLabel({ createdAt: now - DAY_MS }, now), '1 day');
  assert.strictEqual(openLabel({ createdAt: now - 3 * DAY_MS + 60000 }, now), '2 days');
  assert.strictEqual(openLabel({ createdAt: now }, now), '0 days');
  assert.strictEqual(daysOpen({ createdAt: now + DAY_MS }, now), 0);
});

test('a new task starts open today', () => {
  const task = createStore().add({ title: 'fresh' });
  assert.strictEqual(openLabel(task), '0 days');
});

test('the page shows the age behind open tasks only', () => {
  const now = Date.now();
  const store = createStore([
    { title: 'waiting', createdAt: now - 3 * DAY_MS },
    { title: 'finished', done: true, createdAt: now - 5 * DAY_MS },
  ]);
  const rows = renderPage(store.list()).split('<li ').slice(1);
  assert.match(rows[0], /<span class="age">3 days<\/span>/);
  assert.doesNotMatch(rows[1], /class="age"/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
