const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const ownerRows = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th>\s*<td>(\d+)<\/td>\s*<td>(\d+)<\/td>\s*<td[^>]*>(\d+)<\/td>/g)]
  .map((match) => match.slice(1).join(' '));

test('the owner summary counts only the tasks the page shows', () => {
  const tasks = createStore([
    { title: 'late', owner: 'Dana', due: '2020-01-01' }, { title: 'finished', owner: 'Dana', done: true }, { title: 'open', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(ownerRows(renderPage(tasks)), ['Dana 1 1 1', 'Omar 1 0 0']);
  assert.deepStrictEqual(ownerRows(renderPage(tasks.filter((task) => !task.done))), ['Dana 1 0 1', 'Omar 1 0 0']);
});

test('the owner summary escapes names and is left out when there are no tasks', () => {
  assert.deepStrictEqual(ownerRows(renderPage(createStore([{ title: 'x', owner: '<b>' }]).list())), ['&lt;b&gt; 1 0 0']);
  assert.doesNotMatch(renderPage([]), /<table/);
});
