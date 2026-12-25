const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });

test('the page counts the done sample task', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked on the page and in the digest', async () => {
  await post('/tasks', { title: 'Late one', owner: 'Lee', priority: '1', due: '2020-01-02' });
  const page = await get('/?q=late+one');
  assert.match(page, /<li class="overdue">/);
  assert.match(page, /datetime="2020-01-02"/);
  assert.match(await get('/digest'), /Overdue:\n- Late one \(Lee\), due 2020-01-02/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
});

test('a task is edited in place and the filters stay', async () => {
  assert.match(await get('/?edit=1'), /name="title" aria-label="Title" value="Renew the domain"/);
  const saved = await post('/tasks/1/edit?q=domain&owner=Dana', { title: 'Renew <b>domain</b>', owner: 'Dana', priority: '2', due: '' });
  assert.strictEqual(saved.status, 303);
  assert.strictEqual(saved.headers.get('location'), '/?q=domain&owner=Dana');
  const page = await get('/?q=domain&owner=Dana');
  assert.match(page, /Renew &lt;b&gt;domain&lt;\/b&gt;/);
  assert.match(page, /priority p2/);
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ', priority: '2' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x', priority: '2' })).status, 404);
});

test('a deleted task can be undone', async () => {
  const removed = await post('/tasks/2/delete?owner=Omar');
  assert.strictEqual(removed.headers.get('location'), '/?owner=Omar&deleted=2');
  const page = await get('/?owner=Omar&deleted=2');
  assert.match(page, /Deleted “Reply to the supplier”/);
  assert.doesNotMatch(page, /Toggle Reply to the supplier/);
  assert.strictEqual((await post('/tasks/2/restore?owner=Omar')).headers.get('location'), '/?owner=Omar');
  assert.match(await get('/'), /Toggle Reply to the supplier/);
  assert.strictEqual((await post('/tasks/2/restore')).status, 404);
});

test('search and owner filter work together on the page', async () => {
  const page = await get('/?q=the&owner=Omar');
  assert.match(page, /Toggle Reply to the supplier/);
  assert.match(page, /Toggle Plan the summer party/);
  assert.doesNotMatch(page, /Toggle Update the price list/);
  assert.match(await get('/?q=chairs&owner=Omar'), /No tasks match/);
});
