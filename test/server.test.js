const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, () => { base = `http://localhost:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`<span class="title">${title}</span>`));

// The sample tasks are shared, so these tests run in order.
test('the page shows how many tasks are done', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('a past due date is shown as overdue on the page and in the digest', async () => {
  await post('/tasks', { title: 'Late one', priority: '1', due: '2020-01-02' });
  await post('/tasks', { title: 'Later one', due: '2999-01-02' });
  const html = await get('/');
  assert.match(rowOf(html, 'Late one'), /class="overdue"[\s\S]*Overdue, due <time datetime="2020-01-02">/);
  assert.doesNotMatch(rowOf(html, 'Later one'), /overdue/i);
  assert.match(rowOf(html, 'Later one'), /2999-01-02/);
  assert.match(await get('/digest'), /^Overdue:\n- Late one, due 2020-01-02\n/);
});

test('a task is edited in its row and the filters stay on', async () => {
  assert.match(await get('/?owner=Dana&edit=3'), /name="title" aria-label="Title" value="Update the price list"/);
  const saved = await post('/tasks/3/edit?q=price&owner=Dana', { title: 'New <price> list', owner: 'Lee', priority: '4', due: '' });
  assert.strictEqual(saved.headers.get('location'), '/?q=price&owner=Dana');
  assert.match(rowOf(await get('/'), 'New &lt;price&gt; list'), /Lee[\s\S]*High/);
  assert.strictEqual((await post('/tasks/3/edit', { title: ' ', priority: '4' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x', priority: '4' })).status, 404);
});

test('a deleted task leaves the list and Undo brings it back', async () => {
  const deleted = await post('/tasks/2/delete?owner=Omar');
  assert.strictEqual(deleted.headers.get('location'), '/?owner=Omar&deleted=2');
  const html = await get('/?owner=Omar&deleted=2');
  assert.strictEqual(rowOf(html, 'Reply to the supplier'), undefined);
  assert.match(html, /action="\/tasks\/2\/restore\?owner=Omar"[\s\S]*Undo/);
  await post('/tasks/2/restore');
  const restored = await get('/?deleted=2');
  assert.ok(rowOf(restored, 'Reply to the supplier'));
  assert.doesNotMatch(restored, /Undo/);
});

test('the page applies the search and the owner together', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.ok(rowOf(html, 'Reply to the supplier'));
  assert.ok(rowOf(html, 'Plan the summer party'));
  assert.strictEqual(rowOf(html, 'Renew the domain'), undefined);
  assert.match(html, /<option value="Omar" selected>/);
  assert.match(await get('/?q=chairs&owner=Omar'), /No tasks match/);
});
