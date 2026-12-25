const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`<span class="title">${title}</span>`));

test('the page shows the real count of done tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked on the page and in the digest until it is done', async () => {
  await post('/tasks', { title: 'Late', owner: 'Zoe', priority: '1', due: '2020-01-01' });
  await post('/tasks', { title: 'Later', priority: '1', due: '2999-01-01' });
  const html = await get('/');
  assert.match(rowOf(html, 'Late'), /class="overdue"[\s\S]*Overdue: <time datetime="2020-01-01">/);
  assert.match(rowOf(html, 'Later'), /class=""[\s\S]*Due <time datetime="2999-01-01">/);
  assert.match(await get('/digest'), /^Overdue:\n- Late \(Zoe\), due 2020-01-01\n/);
  await post('/tasks/6/toggle');
  assert.doesNotMatch(rowOf(await get('/'), 'Late'), /overdue/i);
  assert.doesNotMatch(await get('/digest'), /Late/);
});

test('a task is edited in its row and the filter is kept', async () => {
  assert.match(await get('/?owner=Dana&edit=3'), /action="\/tasks\/3\/edit\?owner=Dana"[\s\S]*value="Update the price list"/);
  const saved = await post('/tasks/3/edit?q=price&owner=Dana', { title: 'Check <prices>', owner: 'Dana', priority: '4', due: '' });
  assert.strictEqual(saved.headers.get('location'), '/?q=price&owner=Dana');
  assert.match(rowOf(await get('/'), 'Check &lt;prices&gt;'), /High/);
});

test('bad edits and unknown tasks are refused', async () => {
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/1/edit', { due: '2026-02-30' })).status, 400);
  assert.ok(rowOf(await get('/'), 'Renew the domain'));
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/99/${action}`, { title: 'x' })).status, 404);
  }
});

test('a deleted task can be undone from the notice', async () => {
  const removed = await post('/tasks/2/delete?owner=Omar');
  assert.strictEqual(removed.headers.get('location'), '/?owner=Omar&deleted=2');
  const html = await get('/?owner=Omar&deleted=2');
  assert.ok(!rowOf(html, 'Reply to the supplier'));
  assert.match(html, /action="\/tasks\/2\/restore\?owner=Omar"[\s\S]*Undo/);
  await post('/tasks/2/restore?owner=Omar');
  const after = await get('/?owner=Omar&deleted=2');
  assert.ok(rowOf(after, 'Reply to the supplier'));
  assert.doesNotMatch(after, /Undo/);
});

test('search and owner filter combine on the page', async () => {
  const html = await get('/?q=RE&owner=Omar');
  assert.ok(rowOf(html, 'Reply to the supplier'));
  assert.ok(!rowOf(html, 'Renew the domain'));
  assert.ok(!rowOf(html, 'Plan the summer party'));
  assert.match(html, /value="RE"[\s\S]*<option value="Omar" selected>/);
  assert.match(await get('/?q=nothing'), /No tasks match/);
});
