const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const owners = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)]
  .map((match) => match.slice(1).join(' '));

test('the owner counts cover only the tasks the page is given', () => {
  const tasks = createStore([
    { title: 'a', owner: 'Dana', due: '2020-01-01' }, { title: 'b', owner: 'Dana', done: true }, { title: 'c', owner: '<Omar>' }, { title: 'd' },
  ]).list();
  assert.deepStrictEqual(owners(renderPage(tasks)), ['&lt;Omar&gt; 1 0 0', 'Dana 1 1 1', 'No owner 1 0 0']);
  assert.deepStrictEqual(owners(renderPage(tasks.filter((task) => !task.done && task.owner === 'Dana'))), ['Dana 1 0 1']);
  assert.ok(!renderPage([]).includes('<table'));
});
