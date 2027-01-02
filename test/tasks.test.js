const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, daysOpen } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2027-01-02T19:00:00Z');
const ago = (days) => new Date(NOW - days * DAY).toISOString();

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

test('a task counts whole days since it was added', () => {
  const store = createStore([
    { title: 'three days', createdAt: ago(3) },
    { title: 'hours old', createdAt: new Date(NOW - 23 * 60 * 60 * 1000).toISOString() },
  ]);
  assert.deepStrictEqual(store.list().map((task) => daysOpen(task, NOW)), [3, 0]);
});

test('a task added now has no days behind it yet', () => {
  const [task] = createStore([{ title: 'fresh' }]).list();
  assert.strictEqual(daysOpen(task), 0);
});

test('each open task shows how many days it has been open, done tasks do not', () => {
  const store = createStore([
    { title: 'open a while', createdAt: ago(3) },
    { title: 'open one day', createdAt: ago(1) },
    { title: 'just added', createdAt: ago(0) },
    { title: 'finished', createdAt: ago(9), done: true },
  ]);
  const html = renderPage(store.list(), NOW);
  assert.match(html, /open a while<\/span><span class="age">3 days<\/span>/);
  assert.match(html, /open one day<\/span><span class="age">1 day<\/span>/);
  assert.match(html, /just added<\/span><span class="age">Today<\/span>/);
  assert.doesNotMatch(html, /finished<\/span><span class="age">/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
