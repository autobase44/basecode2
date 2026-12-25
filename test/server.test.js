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

test('the page counts the done tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked on the page and in the digest until it is done', async () => {
  await post('/tasks', { title: 'Late one', priority: '1', due: '2020-01-02' });
  const page = await get('/?q=late');
  assert.match(page, /<li class="overdue">/);
  assert.match(page, /2020-01-02<\/time> <strong class="badge">Overdue/);
  assert.match(await get('/digest'), /- Late one, overdue since 2020-01-02/);
  await post('/tasks/6/toggle');
  assert.doesNotMatch(await get('/?q=late'), /class="badge"/);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a task with a bad due date is refused', async () => {
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
});

test('a row is edited in place and keeps the filter', async () => {
  assert.match(await get('/?owner=Dana&edit=3'), /action="\/tasks\/3\/edit\?owner=Dana"/);
  const saved = await post('/tasks/3/edit?owner=Dana', { title: 'Prices & <b>', owner: 'Dana', priority: '4', due: '' });
  assert.strictEqual(saved.status, 303);
  assert.strictEqual(saved.headers.get('location'), '/?owner=Dana');
  assert.match(await get('/'), /Prices &amp; &lt;b&gt;/);
});

test('a refused edit says why and keeps what was typed', async () => {
  const response = await post('/tasks/3/edit', { title: ' ', owner: 'Typed owner', priority: '4', due: '' });
  assert.strictEqual(response.status, 400);
  const page = await response.text();
  assert.match(page, /role="alert">A task needs a title/);
  assert.match(page, /value="Typed owner"/);
  assert.doesNotMatch(await get('/'), /Typed owner/);
});

test('a deleted task can be brought back', async () => {
  const deleted = await post('/tasks/4/delete');
  assert.strictEqual(deleted.headers.get('location'), '/?deleted=4');
  assert.match(await get('/?deleted=4'), /Deleted “Order new chairs”/);
  assert.doesNotMatch(await get('/'), /Order new chairs/);
  await post('/tasks/4/undo');
  assert.match(await get('/'), /Order new chairs/);
  assert.doesNotMatch(await get('/?deleted=4'), /Deleted “/);
});

test('the page combines the search and the owner', async () => {
  const page = await get('/?q=re&owner=Omar');
  assert.match(page, /Reply to the supplier/);
  assert.doesNotMatch(page, /Renew the domain/);
  assert.match(await get('/?q=domain&owner=Omar'), /No tasks match/);
});

test('changing a task that does not exist is a 404', async () => {
  for (const action of ['toggle', 'edit', 'delete', 'undo']) {
    assert.strictEqual((await post(`/tasks/99/${action}`, { title: 'x', priority: '3' })).status, 404);
  }
});
