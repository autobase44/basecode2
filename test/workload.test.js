const test = require('node:test');
const assert = require('node:assert');
const { renderWorkload } = require('../lib/workload');

const rowFor = (html, person) => {
  const rows = html.match(/<tr>.*?<\/tr>/g) || [];
  return rows.find((row) => row.includes(`<td>${person}</td>`)) || '';
};

test('the workload page counts open and finished tasks per person', () => {
  const html = renderWorkload([
    { title: 'a', owner: 'Dana', done: false },
    { title: 'b', owner: 'Dana', done: false },
    { title: 'c', owner: 'Lee', done: true },
    { title: 'd', owner: 'Lee', done: false },
    { title: 'e', owner: 'Lee', done: true },
  ]);
  assert.match(html, /<th>Open tasks<\/th><th>Finished tasks<\/th>/);
  assert.strictEqual(rowFor(html, 'Dana'), '<tr><td>Dana</td><td>2</td><td>0</td></tr>');
  assert.strictEqual(rowFor(html, 'Lee'), '<tr><td>Lee</td><td>1</td><td>2</td></tr>');
});
