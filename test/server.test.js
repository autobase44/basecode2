const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.closeAllConnections();
  server.close();
});

const page = async (path = '/') => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

test('the page counts the done tasks', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('adding a task with a past due date shows it as overdue on the page and in the digest', async () => {
  await post('/tasks', { title: 'Late one', owner: 'Dana', priority: '1', due: '2020-01-02' });
  assert.match(await page('/?q=late'), /<li class="overdue">[^]*Late one[^]*2020-01-02/);
  assert.match(await page('/digest'), /Overdue:\n- Late one \(Dana\), due 2020-01-02/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: '2026-02-30' })).status, 400);
});

test('a task is edited in its row and the filters stay on', async () => {
  assert.match(await page('/?edit=1&owner=Dana'), /action="\/tasks\/1\/edit\?owner=Dana"/);
  const response = await post('/tasks/1/edit?q=domain&owner=Dana', { title: 'Renew "the" <domain>', owner: 'Dana', priority: '4', due: '' });
  assert.strictEqual(response.status, 303);
  assert.strictEqual(response.headers.get('location'), '/?q=domain&owner=Dana');
  assert.match(await page('/?edit=1'), /value="Renew &quot;the&quot; &lt;domain&gt;"/);
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
});

test('a deleted task offers an undo that brings it back', async () => {
  const location = (await post('/tasks/2/delete?owner=Omar')).headers.get('location');
  assert.strictEqual(location, '/?owner=Omar&deleted=2');
  const after = await page(location);
  assert.match(after, /Deleted “Reply to the supplier”/);
  assert.doesNotMatch(after, /class="title">Reply to the supplier/);
  assert.strictEqual((await post('/tasks/2/restore?owner=Omar')).headers.get('location'), '/?owner=Omar');
  const restored = await page(location);
  assert.match(restored, /class="title">Reply to the supplier/);
  assert.doesNotMatch(restored, /Deleted “/);
});

test('search and owner work together on the page', async () => {
  const both = await page('/?q=plan&owner=Omar');
  assert.match(both, /class="title">Plan the summer party/);
  assert.doesNotMatch(both, /class="title">Reply to the supplier/);
  assert.match(await page('/?q=plan&owner=Dana'), /No tasks match/);
});
