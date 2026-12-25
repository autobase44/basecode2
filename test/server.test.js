const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => {
  base = `http://127.0.0.1:${server.address().port}`;
  resolve();
})));
test.after(() => server.close());

const post = (path, fields = {}) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});
const page = (path = '/') => fetch(base + path).then((res) => res.text());

test('the sample list counts one done task', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('editing, deleting and undoing a task over HTTP', async () => {
  let res = await post('/tasks/3/edit?owner=Dana', { title: 'Update prices', owner: 'Lee', priority: '5', due: '2026-01-01' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  assert.match(await page(), /value="Update prices"/);
  assert.strictEqual((await post('/tasks/3/edit', { title: '' })).status, 400);

  res = await post('/tasks/3/delete');
  assert.strictEqual(res.headers.get('location'), '/?deleted=3');
  const afterDelete = await page('/?deleted=3');
  assert.doesNotMatch(afterDelete, /value="Update prices"/);
  assert.match(afterDelete, /action="\/tasks\/3\/restore"/);

  assert.strictEqual((await post('/tasks/3/restore')).status, 303);
  assert.match(await page(), /value="Update prices"/);
  assert.strictEqual((await post('/tasks/3/restore')).status, 404);
});

test('the digest names the overdue sample task', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n(- .*\n)*- Reply to the supplier \(Omar\), due \d{4}-\d{2}-\d{2}/);
});
