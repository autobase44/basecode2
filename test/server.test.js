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
const rows = (html) => html.match(/<li[\s\S]*?<\/li>/g) || [];
const rowOf = (html, title) => rows(html).find((row) => row.includes(`>${title}<`));

test('the page shows the right done count', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('a past due date is shown as overdue on the page and in the digest', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Late one', priority: '1', due: '2020-01-02' })).status, 303);
  const row = rowOf(await get('/'), 'Late one');
  assert.match(row, /class="overdue"/);
  assert.match(row, /2 Jan 2020/);
  assert.match(await get('/digest'), /Overdue:\n- Late one, due 2 Jan 2020/);
  assert.strictEqual((await post('/tasks', { title: 'Bad date', due: 'soon' })).status, 400);
});

test('a task is edited in its row and keeps the filter', async () => {
  const form = rows(await get('/?owner=Dana&edit=3')).find((row) => row.includes('Save'));
  assert.match(form, /value="Update the price list"/);
  const saved = await post('/tasks/3/edit?owner=Dana', { title: 'Prices <b>', owner: 'Dana', priority: '4', due: '' });
  assert.strictEqual(saved.headers.get('location'), '/?owner=Dana');
  assert.match(rowOf(await get('/'), 'Prices &lt;b&gt;'), /High/);
  assert.strictEqual((await post('/tasks/3/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
});

test('a deleted task offers undo, which brings it back', async () => {
  const { headers } = await post('/tasks/2/delete?q=reply');
  assert.strictEqual(headers.get('location'), '/?q=reply&deleted=2');
  const page = await get(headers.get('location'));
  assert.strictEqual(rowOf(page, 'Reply to the supplier'), undefined);
  assert.match(page, /action="\/tasks\/2\/restore\?q=reply"/);
  assert.strictEqual((await post('/tasks/2/restore?q=reply')).headers.get('location'), '/?q=reply');
  assert.ok(rowOf(await get('/'), 'Reply to the supplier'));
  assert.doesNotMatch(await get('/?deleted=2'), /Undo/);
});

test('the page combines search and owner', async () => {
  const page = await get('/?q=the&owner=Omar');
  assert.strictEqual(rows(page).length, 2);
  assert.match(page, /value="the"/);
  assert.match(page, /<option value="Omar" selected>/);
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});

test('the chosen sort is remembered in a cookie and keeps the filter', async () => {
  const current = async (cookie) => {
    const html = await (await fetch(`${base}/`, { headers: { cookie } })).text();
    return html.match(/aria-current="true">([^<]*)</)[1];
  };
  const chosen = await fetch(`${base}/?q=the&owner=Omar&sort=owner`, { redirect: 'manual' });
  assert.strictEqual(chosen.headers.get('location'), '/?q=the&owner=Omar');
  assert.match(chosen.headers.get('set-cookie'), /^sort=owner; .*Max-Age=31536000/);
  assert.strictEqual(await current('other=1; sort=owner'), 'Owner');
  assert.strictEqual(await current('sort=due'), 'Due date');
  assert.strictEqual(await current(''), 'Priority');
  assert.strictEqual(await current('sort=constructor'), 'Priority');
  assert.strictEqual((await fetch(`${base}/?sort=nonsense`, { redirect: 'manual' })).status, 200);
});

test('the owner summary follows the search and the owner filter', async () => {
  await post('/tasks', { title: 'Zebra late', owner: 'Zoe <3', due: '2020-01-02' });
  await post('/tasks', { title: 'Zebra later', owner: 'Zoe <3' });
  await post('/tasks', { title: 'Zebra free' });
  const summaryOf = async (query) => [...(await get(`/?${new URLSearchParams(query)}`)).matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)]
    .map(([, cells]) => cells.replace(/<[^>]*>/g, ' ').trim().split(/\s{2,}/).join('|'));
  assert.deepStrictEqual(await summaryOf({ q: 'zebra' }), ['Zoe &lt;3|2|0|1', 'No owner|1|0|0']);
  assert.deepStrictEqual(await summaryOf({ q: 'later', owner: 'Zoe <3' }), ['Zoe &lt;3|1|0|0']);
  assert.ok((await summaryOf({})).length > 2);
  assert.doesNotMatch(await get('/?q=nothing-like-this'), /<table/);
});

test('a task without an owner leaves no empty gap in its row', async () => {
  await post('/tasks', { title: 'Nobody has this' });
  const page = await get('/');
  assert.doesNotMatch(rowOf(page, 'Nobody has this'), /class="owner"/);
  assert.match(rowOf(page, 'Renew the domain'), /class="owner">Dana</);
});
