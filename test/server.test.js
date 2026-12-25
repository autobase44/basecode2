const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

test('the page shows the done count and updates it after a toggle', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('an overdue task is marked on the page and listed in the digest', async () => {
  await post('/tasks', { title: 'File the report', owner: 'Lee', priority: '1', due: '2020-01-02' });
  assert.match(await get('/?q=file'), /<li class="overdue">[^]*Overdue: <time datetime="2020-01-02">/);
  assert.match(await get('/digest'), /- File the report \(Lee\) - overdue, was due 2020-01-02/);
});

test('a task is edited in its row and the filter is kept', async () => {
  assert.match(await get('/?edit=2'), /action="\/tasks\/2\/edit"[^]*value="Reply to the supplier"/);
  const saved = await post('/tasks/2/edit?q=supplier', { title: 'Call the supplier', owner: 'Lee', priority: '2', due: '' });
  assert.strictEqual(saved.headers.get('location'), '/?q=supplier');
  assert.match(await get('/?q=supplier'), /Call the supplier<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p2">Low/);
});

test('an empty title is refused with a message and the task is kept', async () => {
  const refused = await post('/tasks/3/edit', { title: ' ', owner: 'Dana', priority: '3' });
  assert.strictEqual(refused.status, 400);
  assert.match(await refused.text(), /role="alert">A task needs a title/);
  assert.match(await get('/'), /Update the price list/);
});

test('a deleted task can be undone from the page', async () => {
  const removed = await post('/tasks/5/delete?owner=Omar');
  assert.strictEqual(removed.headers.get('location'), '/?owner=Omar&deleted=5');
  const page = await get('/?owner=Omar&deleted=5');
  assert.match(page, /action="\/tasks\/5\/restore\?owner=Omar"><button>Undo/);
  assert.doesNotMatch(page, /Toggle Plan the summer party/);
  await post('/tasks/5/restore');
  assert.match(await get('/?deleted=5'), /Toggle Plan the summer party/);
  assert.doesNotMatch(await get('/?deleted=5'), /Undo/);
  assert.strictEqual((await post('/tasks/99/delete')).status, 404);
});

test('search and owner work together on the page', async () => {
  const page = await get('/?q=the&owner=Dana');
  assert.match(page, /Toggle Renew the domain/);
  assert.match(page, /Toggle Update the price list/);
  assert.doesNotMatch(page, /Toggle Plan the summer party/);
  assert.match(await get('/?q=chairs&owner=Dana'), /No tasks match/);
});

test('text people type is escaped everywhere it is shown', () => {
  const bad = '"><script>x</script>';
  const store = createStore([{ title: bad, owner: bad }]);
  for (const options of [{ q: bad, owner: bad }, { edit: 1 }, { deleted: store.list()[0] }, { error: bad }]) {
    assert.doesNotMatch(renderPage(store.list(), options), /<script>/);
  }
});
