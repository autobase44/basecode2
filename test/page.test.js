const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const threeDaysAgo = () => new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

test('an open task shows how many days it has been open', () => {
  const store = createStore([{ title: 'Reply to the supplier', createdAt: threeDaysAgo() }]);
  assert.match(renderPage(store.list()), /<span class="age">3 days<\/span>/);
});

test('a finished task shows no day count', () => {
  const store = createStore([{ title: 'Order new chairs', done: true, createdAt: threeDaysAgo() }]);
  const page = renderPage(store.list());
  assert.match(page, /Order new chairs/);
  assert.doesNotMatch(page, /class="age"/);
});
