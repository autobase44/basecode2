const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

test('a task can be added with a due date and shows up in the digest when overdue', async () => {
  const added = await post('/tasks', { title: 'Old invoice', owner: 'Lee', priority: '2', due: '2020-01-02' });
  assert.strictEqual(added.headers.get('location'), '/');
  assert.match(await get('/'), /Overdue: <time>2020-01-02/);
  assert.match(await get('/digest'), /Old invoice \(Lee\) - overdue, was due 2020-01-02/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
});

test('editing saves, keeps the filter, and refuses an empty title', async () => {
  assert.match(await get('/?edit=1'), /action="\/tasks\/1\/edit"/);
  const form = { title: 'Renew both domains', owner: 'Dana', priority: '4', due: '' };
  const saved = await post('/tasks/1/edit?q=renew&owner=Dana', form);
  assert.strictEqual(saved.status, 303);
  assert.strictEqual(saved.headers.get('location'), '/?q=renew&owner=Dana');
  assert.match(await get('/'), /Renew both domains/);
  assert.strictEqual((await post('/tasks/1/edit', { ...form, title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', form)).status, 404);
});

test('deleting offers an undo that brings the task back and keeps the filter', async () => {
  const removed = await post('/tasks/2/delete?owner=Omar');
  assert.strictEqual(removed.headers.get('location'), '/?owner=Omar&deleted=2');
  const page = await get('/?owner=Omar&deleted=2');
  assert.match(page, /action="\/tasks\/2\/restore\?owner=Omar"/);
  assert.doesNotMatch(page, /Toggle Reply to the supplier/);
  assert.strictEqual((await post('/tasks/2/restore?owner=Omar')).headers.get('location'), '/?owner=Omar');
  assert.match(await get('/'), /Toggle Reply to the supplier/);
  assert.strictEqual((await post('/tasks/2/restore')).status, 404);
  assert.strictEqual((await post('/tasks/999/delete')).status, 404);
});

test('the list is narrowed by search and owner together', async () => {
  const page = await get('/?q=p&owner=Omar');
  assert.match(page, /Toggle Plan the summer party/);
  assert.doesNotMatch(page, /Toggle Update the price list/);
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});
