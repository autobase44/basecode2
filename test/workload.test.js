const test = require('node:test');
const assert = require('node:assert');
const { renderWorkload } = require('../lib/workload');

const rows = (html) => [...html.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
  .map(([, owner, open, finished]) => [owner, Number(open), Number(finished)]);

test('the workload table counts open and finished tasks per person', () => {
  const html = renderWorkload([
    { title: 'a', owner: 'Dana', done: false },
    { title: 'b', owner: 'Dana', done: true },
    { title: 'c', owner: 'Lee', done: true },
    { title: 'd', owner: 'Lee', done: true },
    { title: 'e', owner: 'Omar', done: false },
  ]);
  assert.match(html, /<th>Finished<\/th>/);
  assert.deepStrictEqual(rows(html), [['Dana', 1, 1], ['Lee', 0, 2], ['Omar', 1, 0]]);
});
