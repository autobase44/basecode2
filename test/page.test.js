const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/page');

const page = renderPage([{ id: 1, title: 'Renew the domain', owner: 'Dana', priority: 5, done: false }]);

test('each owner is shown in bold', () => {
  assert.ok(page.includes('<strong class="owner">Dana</strong>'));
});

test('owners are still escaped', () => {
  const html = renderPage([{ id: 1, title: 'Task', owner: '<Dana>', priority: 3, done: false }]);
  assert.ok(html.includes('<strong class="owner">&lt;Dana&gt;</strong>'));
});

test('the page has a Print button that prints the list', () => {
  assert.ok(page.includes('onclick="window.print()"'));
});

test('the Print button is left out of the printed page', () => {
  assert.ok(page.includes('@media print { .no-print { display: none; } }'));
});
