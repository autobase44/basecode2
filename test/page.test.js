const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/page');

test('the page has a dark mode switch that remembers the choice', () => {
  const html = renderPage([]);
  assert.match(html, /data-testid="theme-toggle"/);
  assert.match(html, /:root\[data-theme="dark"\]/);
  assert.match(html, /localStorage\.setItem\('theme'/);
});
