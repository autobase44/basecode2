const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, ageLabel } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const DAY_MS = 24 * 60 * 60 * 1000;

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

test('the day count reads "today", "1 day" and "3 days"', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  const store = createStore([
    { title: 'three', priority: 3, createdAt: now - 3 * DAY_MS },
    { title: 'one', priority: 3, createdAt: now - DAY_MS },
    { title: 'fresh', priority: 3, createdAt: now },
  ]);
  const [three, one, fresh] = store.list();
  assert.strictEqual(ageLabel(three, now), '3 days');
  assert.strictEqual(ageLabel(one, now), '1 day');
  assert.strictEqual(ageLabel(fresh, now), 'today');
});

test('a task added now counts as opened today', () => {
  assert.strictEqual(ageLabel(createStore().add({ title: 'new', priority: 3 })), 'today');
});

test('the page shows the day count of open tasks only', () => {
  const now = Date.UTC(2026, 0, 10, 12);
  const store = createStore([
    { title: 'open task', priority: 3, createdAt: now - 3 * DAY_MS },
    { title: 'closed task', priority: 3, createdAt: now - 3 * DAY_MS, done: true },
  ]);
  const html = renderPage(store.list(), now);
  assert.match(html, /open task<\/span>\s*<span class="age">3 days<\/span>/);
  assert.strictEqual((html.match(/class="age"/g) || []).length, 1);
});
