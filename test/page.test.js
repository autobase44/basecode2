const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const TODAY = '2026-12-25';
const sample = () => createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: '2026-12-20' },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: '2027-01-10' },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
]);

test('the summary shows the real done count', () => {
  const html = renderPage(sample().list(), { today: TODAY });
  assert.match(html, /1 of 4 done, 3 open, 1 overdue/);
});

test('due dates show and overdue rows stand out', () => {
  const html = renderPage(sample().list(), { today: TODAY });
  assert.match(html, /<li class="overdue" data-id="1">/);
  assert.match(html, /Due 2026-12-20 <strong class="badge">Overdue<\/strong>/);
  assert.match(html, /Due 2027-01-10<\/span>/);
  assert.strictEqual((html.match(/class="badge"/g) || []).length, 1);
});

test('each row has an edit form filled with its values', () => {
  const html = renderPage(sample().list(), { today: TODAY });
  assert.match(html, /action="\/tasks\/1\/edit"/);
  assert.match(html, /name="title" value="Renew the domain"/);
  assert.match(html, /<option value="5" selected>Urgent<\/option>/);
  assert.match(html, /name="due" value="2026-12-20"/);
});

test('a just-deleted task shows an Undo button', () => {
  const store = sample();
  const deleted = store.remove(3);
  const html = renderPage(store.list(), { today: TODAY, deleted });
  assert.match(html, /Deleted “Update the price list”/);
  assert.match(html, /action="\/tasks\/3\/restore"/);
  assert.doesNotMatch(html, /data-id="3"/);
});

test('search and owner filter narrow the list and are kept in the forms', () => {
  const html = renderPage(sample().list(), { today: TODAY, q: 'the', owner: 'Dana' });
  assert.match(html, /data-id="1"/);
  assert.match(html, /data-id="3"/);
  assert.doesNotMatch(html, /data-id="2"/);
  assert.match(html, /<option value="Dana" selected>Dana<\/option>/);
  assert.match(html, /name="return" value="\?q=the&amp;owner=Dana"/);
  assert.match(renderPage(sample().list(), { today: TODAY, q: 'zzz' }), /No tasks match/);
});
