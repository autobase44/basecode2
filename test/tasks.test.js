const test = require('node:test');
const assert = require('node:assert');
const { createStore, formatDaysOpen, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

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

test('a task reports the whole days it has been open', () => {
  const now = Date.parse('2027-01-01T12:00:00.000Z');
  const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
  assert.strictEqual(formatDaysOpen({ createdAt: daysAgo(3) }, now), '3 days');
  assert.strictEqual(formatDaysOpen({ createdAt: daysAgo(1) }, now), '1 day');
  assert.strictEqual(formatDaysOpen({ createdAt: daysAgo(0) }, now), 'today');
  assert.strictEqual(formatDaysOpen({ createdAt: daysAgo(-2) }, now), 'today');
  assert.strictEqual(formatDaysOpen(createStore().add({ title: 'new' }), now), 'today');
});

test('the list shows the days open for open tasks only', () => {
  const now = Date.now();
  const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
  const store = createStore([
    { title: 'waiting', createdAt: daysAgo(3) },
    { title: 'finished', createdAt: daysAgo(9), done: true },
  ]);
  const html = renderPage(store.list());
  assert.match(html, /class="age">3 days</);
  assert.doesNotMatch(html, /9 days/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
