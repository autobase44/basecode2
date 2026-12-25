const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the sample list counts one done task', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('editing a task through the form saves it and keeps the filter', async () => {
  const res = await post('/tasks/3/edit?owner=Dana', { title: 'Update the prices', owner: 'Dana', priority: '4', due: '' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  assert.match(await page(), /Update the prices/);
  assert.strictEqual((await post('/tasks/3/edit', { title: '' })).status, 400);
});

test('deleting a task offers undo, and undo brings it back', async () => {
  const res = await post('/tasks/5/delete');
  assert.strictEqual(res.headers.get('location'), '/?deleted=5');
  const html = await page('?deleted=5');
  assert.match(html, /Deleted “Plan the summer party”/);
  assert.doesNotMatch(html, /data-task-id="5"/);
  await post('/tasks/5/restore');
  assert.match(await page(), /data-task-id="5"/);
});

test('search and owner filter combine on the page', async () => {
  const html = await page('?q=the&owner=Dana');
  assert.match(html, /Renew the domain/);
  assert.doesNotMatch(html, /Reply to the supplier|Plan the summer party/);
});

test('the digest shows the overdue sample task', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n- Reply to the supplier \(Omar\), due \d{4}-\d{2}-\d{2}/);
});
