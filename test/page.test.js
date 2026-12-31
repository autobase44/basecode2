const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5 },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4 },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
]);

test('a search shows how many tasks match and offers a clear link', () => {
  const html = renderPage(store.list(), 'dana');
  assert.match(html, /<p data-testid="match-count">2 of 3 tasks match “dana”/);
  assert.match(html, /data-testid="clear-search"/);
});

test('a search with no matches counts zero and still offers a clear link', () => {
  const html = renderPage(store.list(), 'zzz');
  assert.match(html, /0 of 3 tasks match “zzz”/);
  assert.match(html, /data-testid="clear-search"/);
});

test('without a search there is no count and no clear link', () => {
  const html = renderPage(store.list(), '');
  assert.doesNotMatch(html, /match-count/);
  assert.doesNotMatch(html, /clear-search/);
});
