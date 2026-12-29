const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const page = async (path = '/') => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`<span class="title">${title}</span>`));
const idOf = (html, title) => rowOf(html, title).match(/\/tasks\/(\d+)\/toggle/)[1];

test('the page shows the real done count', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('the page shows due dates and marks overdue tasks until they are done', async () => {
  await post('/tasks', { title: 'Late one', due: '2020-01-02' });
  await post('/tasks', { title: 'Future one', due: '2999-01-02' });
  const html = await page();
  assert.match(rowOf(html, 'Late one'), /class="overdue"[\s\S]*Overdue[\s\S]*2 Jan 2020/);
  assert.match(rowOf(html, 'Future one'), /2 Jan 2999/);
  assert.doesNotMatch(rowOf(html, 'Future one'), /overdue/i);
  assert.match(await page('/digest'), /Overdue:\n- Late one, due 2 Jan 2020/);
  await post(`/tasks/${idOf(html, 'Late one')}/toggle`);
  assert.doesNotMatch(rowOf(await page(), 'Late one'), /overdue/i);
  assert.strictEqual((await post('/tasks', { title: 'Bad date', due: '2026-02-30' })).status, 400);
});

test('a task is edited in its own row, and its text is escaped', async () => {
  await post('/tasks', { title: 'Edit me', owner: 'Dana' });
  const id = idOf(await page(), 'Edit me');
  const editing = await page(`/?edit=${id}`);
  assert.match(editing, new RegExp(`<li class="editing">\\s*<form method="post" action="/tasks/${id}/edit">`));
  assert.match(editing, /name="title"[^>]*value="Edit me"/);
  const saved = await post(`/tasks/${id}/edit`, { title: '<b>"Edited"</b>', owner: 'Lee', priority: '5', due: '' });
  assert.strictEqual(saved.status, 303);
  const row = rowOf(await page(), '&lt;b&gt;&quot;Edited&quot;&lt;/b&gt;');
  assert.match(row, /Lee[\s\S]*Urgent/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: '' })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a deleted task can be undone from the page', async () => {
  await post('/tasks', { title: 'Delete me' });
  const id = idOf(await page(), 'Delete me');
  const { headers } = await post(`/tasks/${id}/delete`);
  const after = await page(headers.get('location'));
  assert.strictEqual(rowOf(after, 'Delete me'), undefined);
  assert.match(after, new RegExp(`Deleted “Delete me”[\\s\\S]*action="/tasks/${id}/restore"`));
  await post(`/tasks/${id}/restore`);
  assert.ok(rowOf(await page(), 'Delete me'));
  assert.doesNotMatch(await page(headers.get('location')), /Deleted “/);
  assert.strictEqual((await post('/tasks/999/delete')).status, 404);
});

test('search and owner work together and survive an action', async () => {
  const html = await page('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain'));
  assert.ok(rowOf(html, 'Update the price list'));
  assert.strictEqual(rowOf(html, 'Plan the summer party'), undefined);
  assert.match(html, /value="the"/);
  assert.match(html, /<option value="Dana" selected>/);
  const { headers } = await post('/tasks/1/toggle?q=the&owner=Dana');
  assert.strictEqual(headers.get('location'), '/?q=the&owner=Dana');
  assert.match(await page('/?q=nothing+like+this'), /No tasks match/);
});

test('the chosen order is remembered for that person only', async () => {
  const current = (html) => html.match(/aria-current="true">([^<]+)</)[1];
  const open = (path, cookie = '') => fetch(base + path, { headers: { cookie } });
  assert.strictEqual(current(await page()), 'Priority');

  const picked = await open('/?q=the&sort=owner');
  const [cookie] = picked.headers.get('set-cookie').split(';');
  const html = await picked.text();
  assert.strictEqual(current(html), 'Owner');
  assert.match(html, /href="\/\?q=the&amp;sort=due"/);

  const again = await (await open('/', `other=1; ${cookie}`)).text();
  assert.strictEqual(current(again), 'Owner');
  assert.ok(again.indexOf('Update the price list') < again.indexOf('Reply to the supplier'));
  assert.strictEqual(current(await page()), 'Priority');
});

test('an unknown order is ignored', async () => {
  for (const [path, cookie] of [['/?sort=constructor', ''], ['/', 'sort=nope']]) {
    const response = await fetch(base + path, { headers: { cookie } });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.headers.get('set-cookie'), null);
    assert.match(await response.text(), /aria-current="true">Priority</);
  }
});

test('the owner summary follows the search and the owner filter', async () => {
  await post('/tasks', { title: 'Zebra late', owner: '<Zoe>', due: '2020-01-02' });
  await post('/tasks', { title: 'Zebra later', owner: '<Zoe>' });
  await post('/tasks', { title: 'Zebra alone' });
  const owners = async (path) => [...(await page(path)).matchAll(/<th scope="row">(.*?)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)]
    .map((match) => match.slice(1).join(' '));
  assert.deepStrictEqual(await owners('/?q=zebra'), ['&lt;Zoe&gt; 2 0 1', 'No owner 1 0 0']);
  assert.deepStrictEqual(await owners('/?q=late&owner=%3CZoe%3E'), ['&lt;Zoe&gt; 2 0 1']);
  await post(`/tasks/${idOf(await page(), 'Zebra late')}/toggle`);
  assert.deepStrictEqual(await owners('/?q=zebra&owner=%3CZoe%3E'), ['&lt;Zoe&gt; 1 1 0']);
  assert.doesNotMatch(await page('/?q=nothing+like+this'), /<table/);
});
