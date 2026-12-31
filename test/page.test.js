const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/page');

test('the page shows the age behind open tasks only', () => {
  const now = Date.parse('2026-01-10T12:00:00Z');
  const createdAt = '2026-01-07T12:00:00Z';
  const html = renderPage([
    { id: 1, title: 'open task', owner: 'Dana', priority: 3, done: false, createdAt },
    { id: 2, title: 'done task', owner: 'Lee', priority: 3, done: true, createdAt },
  ], now);
  assert.strictEqual(html.match(/class="age"/g).length, 1);
  assert.match(html, /<time class="age" datetime="2026-01-07T12:00:00Z">3 days<\/time>/);
});
