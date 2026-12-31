const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, daysOpen } = require('../lib/tasks');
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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

const DAY = 24 * 60 * 60 * 1000;

test('days open counts whole days and never goes negative', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  assert.strictEqual(daysOpen({ createdAt: now - 3 * DAY }, now), 3);
  assert.strictEqual(daysOpen({ createdAt: now - 23 * 60 * 60 * 1000 }, now), 0);
  assert.strictEqual(daysOpen({ createdAt: now + DAY }, now), 0);
});

test('each open task shows how many days it has been open', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  const store = createStore([
    { title: 'older', createdAt: now - 3 * DAY },
    { title: 'yesterday', createdAt: now - DAY },
    { title: 'fresh', createdAt: now },
    { title: 'finished', createdAt: now - 5 * DAY, done: true },
  ]);
  const html = renderPage(store.list(), now);
  assert.match(html, /<span class="age">3 days<\/span>/);
  assert.match(html, /<span class="age">1 day<\/span>/);
  assert.match(html, /<span class="age">today<\/span>/);
  const doneRow = html.split('<li class="done">')[1].split('</li>')[0];
  assert.doesNotMatch(doneRow, /class="age"/);
});
