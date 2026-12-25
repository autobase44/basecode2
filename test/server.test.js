const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

// These run in order against one server that starts with the sample tasks.
let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const shown = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);

test('the page shows the right count', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('a task added with a past due date is marked overdue on the page and in the digest', async () => {
  assert.strictEqual((await post('/tasks', { title: 'File <taxes>', owner: 'Lee', priority: '1', due: '2020-01-02' })).status, 303);
  await post('/tasks', { title: 'Far away', priority: '1', due: '2999-01-02' });
  const html = await get('/');
  assert.match(html, /Overdue: Jan 2, 2020/);
  assert.match(html, /Due Jan 2, 2999/);
  assert.strictEqual(html.match(/<li class="overdue">/g).length, 1);
  assert.match(await get('/digest'), /- File <taxes> \(Lee\) - overdue, was due Jan 2, 2020/);
});

test('a task is edited in its row', async () => {
  assert.match(await get('/?edit=3'), /action="\/tasks\/3\/edit"[^]*value="Update the price list"/);
  assert.strictEqual((await post('/tasks/3/edit', { title: 'Update prices', owner: 'Lee', priority: '4', due: '' })).status, 303);
  assert.match(await get('/'), /Update prices<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p4">High/);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
});

test('an invalid edit is refused with the reason and the form still open', async () => {
  const response = await post('/tasks/3/edit', { title: ' ' });
  assert.strictEqual(response.status, 400);
  const html = await response.text();
  assert.match(html, /role="alert">A task needs a title/);
  assert.match(html, /value="Update prices"/);
});

test('a deleted task can be brought back with Undo', async () => {
  const response = await post('/tasks/2/delete');
  const location = response.headers.get('location');
  assert.strictEqual(location, '/?deleted=2');
  const html = await get(location);
  assert.ok(!shown(html).includes('Reply to the supplier'));
  assert.match(html, /action="\/tasks\/2\/restore"><button>Undo/);
  assert.strictEqual((await post('/tasks/2/restore')).status, 303);
  assert.ok(shown(await get('/')).includes('Reply to the supplier'));
  assert.ok(!(await get(location)).includes('Undo'));
});

test('search and owner work together and stay on after an action', async () => {
  assert.deepStrictEqual(shown(await get('/?q=the&owner=Omar')), ['Reply to the supplier', 'Plan the summer party']);
  assert.deepStrictEqual(shown(await get('/?q=party&owner=Omar')), ['Plan the summer party']);
  assert.match(await get('/?q=party&owner=Dana'), /No tasks match/);
  assert.strictEqual((await post('/tasks/5/toggle?q=party&owner=Omar')).headers.get('location'), '/?q=party&owner=Omar');
});

test('adding a task the filter would hide clears the filter', async () => {
  assert.strictEqual((await post('/tasks?owner=Omar', { title: 'Mine', owner: 'Omar' })).headers.get('location'), '/?owner=Omar');
  assert.strictEqual((await post('/tasks?owner=Omar', { title: 'Theirs', owner: 'Dana' })).headers.get('location'), '/');
});
