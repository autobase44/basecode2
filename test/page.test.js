const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/page');

test('the page offers a search box and one row per task', () => {
  const html = renderPage([
    { id: 1, title: 'Renew the domain', owner: 'Dana', priority: 5, done: false },
    { id: 2, title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
  ]);
  assert.match(html, /data-testid="search"/);
  assert.match(html, /data-testid="clear-search"/);
  assert.match(html, /data-testid="match-count"/);
  assert.match(html, /aria-label="Search tasks by title or owner"/);
  assert.strictEqual((html.match(/<li /g) || []).length, 2);
});
