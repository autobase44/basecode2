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

test('a task can be added, edited, deleted and restored', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks', { title: 'Pay rent', owner: 'Dana', priority: '2', due: '2000-01-01' });
  assert.match(await get('/'), /Overdue: 2000-01-01/);
  assert.match(await get('/digest'), /- Pay rent \(Dana\), overdue since 2000-01-01/);

  assert.match(await get('/?edit=6'), /value="Pay rent"/);
  await post('/tasks/6/edit', { title: 'Pay the rent', owner: 'Lee', priority: '5', due: '' });
  const edited = await get('/?q=pay&owner=Lee');
  assert.match(edited, /Pay the rent/);
  assert.doesNotMatch(edited, /Overdue:|Renew the domain/);

  const removed = await post('/tasks/6/delete?q=pay&owner=Lee');
  assert.strictEqual(removed.headers.get('location'), '/?q=pay&owner=Lee&deleted=6');
  const afterDelete = await get('/?deleted=6');
  assert.match(afterDelete, /1 of 5 done/);
  assert.match(afterDelete, /Undo/);

  const restored = await post('/tasks/6/restore?q=pay&owner=Lee');
  assert.strictEqual(restored.headers.get('location'), '/?q=pay&owner=Lee');
  assert.match(await get('/'), /1 of 6 done/);
});

test('bad input is refused and unknown tasks are not found', async () => {
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  assert.match(await get('/'), /Renew the domain/);
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/999/${action}`, { title: 'x' })).status, 404);
  }
});
