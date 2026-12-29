const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const owners = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)].map((match) => match.slice(1).join(' '));

test('the owner summary counts only the tasks the page shows', () => {
  const tasks = createStore([
    { title: 'a', owner: 'Dana', due: '2020-01-01' }, { title: 'b', owner: '<Omar>' }, { title: 'c', done: true },
  ]).list();
  assert.deepStrictEqual(owners(renderPage(tasks)), ['&lt;Omar&gt; 1 0 0', 'Dana 1 0 1', 'No owner 0 1 0']);
  assert.deepStrictEqual(owners(renderPage(tasks.slice(0, 1))), ['Dana 1 0 1']);
});

test('the owner summary is left out when there are no tasks', () => {
  assert.doesNotMatch(renderPage([]), /<table/);
});
