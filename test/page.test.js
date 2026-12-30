const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

test('the owner summary sits above the list, escapes names and labels tasks without an owner', () => {
  const html = renderPage(createStore([{ title: 'a', owner: '<b>Dana</b>', due: '2020-01-01' }, { title: 'b' }]).list());
  assert.ok(html.indexOf('class="owners"') < html.indexOf('<ul>'));
  assert.match(html, /<th scope="row">&lt;b&gt;Dana&lt;\/b&gt;<\/th><td>1<\/td><td>0<\/td><td class="overdue">1<\/td>/);
  assert.match(html, /<th scope="row">No owner<\/th><td>1<\/td><td>0<\/td><td>0<\/td>/);
});

test('an empty list has no owner summary', () => {
  assert.doesNotMatch(renderPage([]), /<table/);
});
