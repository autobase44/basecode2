const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const rowOf = (html, id) => (html.match(new RegExp(`<li class="[^"]*" id="task-${id}">[\\s\\S]*?</li>`)) || [''])[0];

test('the page shows the right counts', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked on the page and in the digest until it is done', async () => {
  await post('/tasks/5/edit', { due: '2020-01-02' });
  assert.match(rowOf(await get('/'), 5), /class="overdue"[\s\S]*Overdue[\s\S]*2020-01-02/);
  assert.match(await get('/digest'), /Overdue:\n- Plan the summer party \(Omar\), due 2020-01-02/);
  await post('/tasks/5/toggle');
  assert.doesNotMatch(rowOf(await get('/'), 5), /overdue/i);
  assert.doesNotMatch(await get('/digest'), /summer party/);
  await post('/tasks/5/toggle');
});

test('editing in the row saves, and a refused edit keeps what was typed', async () => {
  assert.match(rowOf(await get('/?edit=3'), 3), /action="\/tasks\/3\/edit"[\s\S]*value="Update the price list"/);
  assert.strictEqual((await post('/tasks/3/edit', { title: '<b>Prices</b>', owner: 'Lee', priority: '4', due: '' })).status, 303);
  assert.match(rowOf(await get('/'), 3), /&lt;b&gt;Prices&lt;\/b&gt;[\s\S]*Lee[\s\S]*High/);
  const refused = await post('/tasks/3/edit', { title: 'Typed title', owner: 'Lee', priority: '4', due: '2026-02-30' });
  assert.strictEqual(refused.status, 400);
  assert.match(await refused.text(), /real date[\s\S]*value="Typed title"/);
  assert.doesNotMatch(await get('/'), /Typed title/);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
});

test('delete offers Undo, keeps the filter, and Undo brings the task back', async () => {
  const gone = await post('/tasks/2/delete?q=reply&owner=Omar');
  assert.strictEqual(gone.headers.get('location'), '/?q=reply&owner=Omar&deleted=2');
  const page = await get(gone.headers.get('location'));
  assert.strictEqual(rowOf(page, 2), '');
  assert.match(page, /action="\/tasks\/2\/restore\?q=reply&amp;owner=Omar"><button>Undo/);
  assert.strictEqual((await post('/tasks/2/restore')).status, 303);
  assert.match(rowOf(await get('/?deleted=2'), 2), /Reply to the supplier/);
  assert.doesNotMatch(await get('/?deleted=2'), /Undo/);
});

test('search and owner filter work together on the page', async () => {
  const page = await get('/?q=RE&owner=Omar');
  assert.match(page, /Showing 1 of 5/);
  assert.match(rowOf(page, 2), /Reply/);
  assert.strictEqual(rowOf(page, 1), '');
  assert.match(await get('/?q=zzz&owner=Omar'), /No tasks match/);
});

test('the chosen sort is remembered, and an unknown one is ignored', async () => {
  const order = (html) => [...html.matchAll(/id="task-(\d+)"/g)].map((match) => Number(match[1]));
  const chosen = await fetch(`${base}/?sort=owner`);
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  assert.strictEqual(cookie, 'sort=owner');
  const byOwner = order(await chosen.text());
  const open = async (path, value) => (await fetch(base + path, { headers: { cookie: value } })).text();
  const again = await open('/', `other=1; ${cookie}`);
  assert.deepStrictEqual(order(again), byOwner);
  assert.match(again, /<option value="owner" selected>Owner/);
  assert.notDeepStrictEqual(order(await get('/')), byOwner);
  for (const bad of ['nope', 'constructor']) {
    assert.strictEqual((await fetch(`${base}/?sort=${bad}`)).headers.get('set-cookie'), null);
    assert.match(await open('/', `sort=${bad}`), /<option value="priority" selected>Priority/);
  }
});

test('the owner summary follows the search and the owner filter', async () => {
  await post('/tasks', { title: 'Late report', owner: 'Zoe', due: '2020-01-02' });
  await post('/tasks', { title: 'Next report', owner: 'Zoe' });
  await post('/tasks', { title: 'Shared report' });
  const counts = async (path) => Object.fromEntries([...(await get(path)).matchAll(/<th scope="row">(.*?)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)]
    .map(([, owner, ...numbers]) => [owner, numbers.map(Number)]));
  const all = await counts('/');
  assert.deepStrictEqual(all.Zoe, [2, 0, 1]);
  assert.deepStrictEqual(all['No owner'], [1, 0, 0]);
  assert.deepStrictEqual(await counts('/?q=report'), { Zoe: [2, 0, 1], 'No owner': [1, 0, 0] });
  assert.deepStrictEqual(await counts('/?q=next&owner=Zoe'), { Zoe: [1, 0, 0] });
  assert.doesNotMatch(await get('/?q=zzz'), /<table/);
});
