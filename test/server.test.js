const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../server');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

async function withApp(seed, run) {
  const server = createApp(createStore(seed)).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (path) => fetch(base + path).then((res) => res.text());
  const post = (path, form = {}, referer = `${base}/`) => fetch(base + path, {
    method: 'POST', redirect: 'manual', body: new URLSearchParams(form), headers: { referer },
  });
  try { await run({ base, get, post }); } finally { server.close(); }
}

test('the page summary shows the real done count', () => {
  const html = renderPage(createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]).list());
  assert.match(html, /1 of 3 done, 2 open/);
});

test('due dates are shown and overdue rows are marked', () => {
  const html = renderPage(createStore([
    { title: 'late', due: '2026-12-01' }, { title: 'soon', due: '2027-01-01' },
  ]).list(), { on: '2026-12-25' });
  assert.match(html, /<li class="overdue" data-id="1">[\s\S]*Overdue · 2026-12-01/);
  assert.match(html, /<li class="" data-id="2">[\s\S]*Due 2027-01-01/);
  assert.match(html, /1 overdue/);
});

test('adding with a due date and editing a task in place save over HTTP', async () => {
  await withApp([{ title: 'old', owner: 'Dana' }], async ({ get, post }) => {
    assert.strictEqual((await post('/tasks', { title: 'new', due: '2027-03-01' })).status, 303);
    assert.match(await get('/'), /Due 2027-03-01/);
    const res = await post('/tasks/1/edit', { title: 'renamed', owner: 'Lee', priority: '5', due: '' });
    assert.strictEqual(res.status, 303);
    const html = await get('/');
    assert.match(html, /<span class="title">renamed<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p5">Urgent/);
    assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
    assert.strictEqual((await post('/tasks/42/edit', { title: 'x' })).status, 404);
  });
});

test('deleting shows an undo banner and undo brings the task back', async () => {
  await withApp([{ title: 'keep' }, { title: 'drop me' }], async ({ base, get, post }) => {
    const res = await post('/tasks/2/delete', {}, `${base}/?owner=&q=dr`);
    assert.strictEqual(res.headers.get('location'), '/?q=dr&deleted=2');
    const html = await get(res.headers.get('location'));
    assert.doesNotMatch(html, /<span class="title">drop me/);
    assert.match(html, /Deleted “drop me”[\s\S]*action="\/tasks\/2\/restore"/);
    assert.strictEqual((await post('/tasks/2/restore')).status, 303);
    assert.match(await get('/'), /<span class="title">drop me/);
    assert.doesNotMatch(await get('/?deleted=2'), /Deleted/);
    assert.strictEqual((await post('/tasks/2/restore')).status, 404);
  });
});

test('search and owner filter work together on the page and survive actions', async () => {
  await withApp([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the price board', owner: 'Omar' },
  ], async ({ base, get, post }) => {
    const html = await get('/?q=price&owner=Dana');
    const shown = [...html.matchAll(/<span class="title">([^<]+)/g)].map((m) => m[1]);
    assert.deepStrictEqual(shown, ['Update the price list']);
    assert.match(html, /Showing 1 of 3/);
    assert.match(html, /<option value="Dana" selected>/);
    const res = await post('/tasks/2/toggle', {}, `${base}/?q=price&owner=Dana`);
    assert.strictEqual(res.headers.get('location'), '/?q=price&owner=Dana');
  });
});

test('/digest includes overdue tasks', async () => {
  await withApp([{ title: 'file taxes', owner: 'Lee', priority: 2, due: '2020-01-01' }], async ({ get }) => {
    assert.strictEqual(await get('/digest'), 'Overdue:\n- file taxes (Lee, due 2020-01-01)');
  });
});
