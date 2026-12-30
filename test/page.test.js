const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const ownerRows = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)]
  .map(([, owner, ...counts]) => [owner, ...counts.map(Number)]);

const tasks = createStore([
  { title: 'late', owner: 'Dana', due: '2000-01-01' }, { title: 'finished', owner: 'Dana', done: true },
  { title: 'open', owner: 'Omar' }, { title: 'unowned' },
]).list();

test('the page shows open, done and overdue counts per owner', () => {
  assert.deepStrictEqual(ownerRows(renderPage(tasks)), [['Dana', 1, 1, 1], ['Omar', 1, 0, 0], ['No owner', 1, 0, 0]]);
});

test('the owner counts cover only the tasks the page is given', () => {
  assert.deepStrictEqual(ownerRows(renderPage(tasks.filter((task) => !task.done && task.owner))), [['Dana', 1, 0, 1], ['Omar', 1, 0, 0]]);
  assert.doesNotMatch(renderPage([]), /<table/);
});

test('owner names are escaped in the summary', () => {
  const html = renderPage(createStore([{ title: 'a', owner: '<b>Eve</b>' }]).list());
  assert.match(html, /<th scope="row">&lt;b&gt;Eve&lt;\/b&gt;<\/th>/);
});
