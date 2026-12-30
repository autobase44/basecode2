const test = require('node:test');
const assert = require('node:assert');
const { createStore, daysOpen } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 0, 10, 12);

test('days open counts whole days since the task was created', () => {
  const task = createStore([{ title: 'older', createdAt: NOW - 3 * DAY }]).list()[0];
  assert.strictEqual(daysOpen(task, NOW), 3);
  assert.strictEqual(daysOpen({ ...task, createdAt: NOW - 12 * 60 * 60 * 1000 }, NOW), 0);
});

test('an open task shows how many days it has been open', () => {
  const store = createStore([
    { title: 'older', createdAt: NOW - 3 * DAY },
    { title: 'newer', createdAt: NOW - 1 * DAY },
    { title: 'fresh', createdAt: NOW },
  ]);
  const html = renderPage(store.list(), NOW);
  assert.match(html, /<span class="title">older<\/span>\s*<span class="age">3 days<\/span>/);
  assert.match(html, /<span class="title">newer<\/span>\s*<span class="age">1 day<\/span>/);
  assert.match(html, /<span class="title">fresh<\/span>\s*<span class="age">today<\/span>/);
});

test('a done task shows no day count', () => {
  const store = createStore([{ title: 'finished', done: true, createdAt: NOW - 5 * DAY }]);
  const html = renderPage(store.list(), NOW);
  assert.doesNotMatch(html, /class="age"/);
});
