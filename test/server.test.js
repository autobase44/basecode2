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

test('the page counts the done sample tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('a task can be added overdue, edited, deleted and restored', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Late <b>', owner: 'Ana', due: '2020-01-02' })).status, 303);
  let html = await get('/?q=late');
  assert.match(html, /class="overdue"/);
  assert.match(html, /Overdue: <time datetime="2020-01-02">/);
  assert.match(html, /Late &lt;b&gt;/);
  assert.match(await get('/digest'), /Overdue:\n- Late <b> \(Ana\), due 2020-01-02/);

  assert.match(await get('/?edit=6'), /action="\/tasks\/6\/edit"/);
  const edited = await post('/tasks/6/edit?q=late&owner=Ana', { title: 'Later', owner: 'Ana', priority: '4', due: '' });
  assert.strictEqual(edited.headers.get('location'), '/?q=late&owner=Ana');
  html = await get('/?q=later');
  assert.match(html, /High/);
  assert.doesNotMatch(html, /class="overdue"/);

  const removed = await post('/tasks/6/delete?q=later');
  assert.strictEqual(removed.headers.get('location'), '/?q=later&deleted=6');
  html = await get('/?q=later&deleted=6');
  assert.match(html, /No tasks match/);
  assert.match(html, /action="\/tasks\/6\/restore\?q=later"/);
  assert.strictEqual((await post('/tasks/6/restore')).status, 303);
  assert.match(await get('/?q=later&deleted=6'), /<span class="title">Later<\/span>/);
  assert.doesNotMatch(await get('/?deleted=6'), /Undo/);
});

test('invalid input is refused with a message', async () => {
  const response = await post('/tasks/1/edit', { title: ' ' });
  assert.strictEqual(response.status, 400);
  assert.match(await response.text(), /role="alert">A task needs a title/);
  assert.match(await get('/'), /Renew the domain/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
  assert.strictEqual((await post('/tasks/99/delete')).status, 404);
});

test('the page filters by search and owner together', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.match(html, /Renew the domain/);
  assert.match(html, /Update the price list/);
  assert.doesNotMatch(html, /Reply to the supplier/);
  assert.match(html, /<option value="Dana" selected>/);
});
