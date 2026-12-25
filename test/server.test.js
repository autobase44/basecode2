const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.close();
  server.closeAllConnections();
});

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const row = (html, title) => html.match(/<li[\s\S]*?<\/li>/g).find((item) => item.includes(`>${title}<`));

/** Adds a task and returns its id. */
async function add(fields) {
  assert.strictEqual((await post('/tasks', fields)).status, 303);
  return row(await get('/'), fields.title).match(/\/tasks\/(\d+)\//)[1];
}

test('the page shows how many tasks are done', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('an overdue task is marked on the page and listed in the digest until it is done', async () => {
  const id = await add({ title: 'Late one', priority: '1', due: '2020-01-02' });
  const late = row(await get('/'), 'Late one');
  assert.match(late, /class="overdue"/);
  assert.match(late, /Overdue: <time datetime="2020-01-02">2 Jan 2020/);
  assert.match(await get('/digest'), /- Late one, overdue since 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.doesNotMatch(row(await get('/'), 'Late one'), /overdue/i);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a future due date is shown without the overdue mark', async () => {
  await add({ title: 'Later', due: '2999-01-02' });
  const later = row(await get('/'), 'Later');
  assert.match(later, /Due <time datetime="2999-01-02">/);
  assert.doesNotMatch(later, /overdue/i);
});

test('a task is edited in its row', async () => {
  const id = await add({ title: 'Draft', owner: 'Dana' });
  assert.match(await get(`/?edit=${id}`), /<li class="editing">[\s\S]*value="Draft"/);
  await post(`/tasks/${id}/edit`, { title: 'Final', owner: 'Lee', priority: '5', due: '' });
  const html = await get('/');
  assert.match(row(html, 'Final'), /Lee[\s\S]*Urgent/);
  assert.strictEqual(row(html, 'Draft'), undefined);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a deleted task can be undone from the page', async () => {
  const id = await add({ title: 'Oops' });
  const { headers } = await post(`/tasks/${id}/delete`);
  const html = await get(headers.get('location'));
  assert.strictEqual(row(html, 'Oops'), undefined);
  assert.match(html, new RegExp(`action="/tasks/${id}/restore"`));
  await post(`/tasks/${id}/restore`);
  assert.ok(row(await get('/'), 'Oops'));
  assert.doesNotMatch(await get(headers.get('location')), /Undo/);
});

test('search and owner filter combine and survive an action', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.ok(row(html, 'Reply to the supplier'));
  assert.ok(row(html, 'Plan the summer party'));
  assert.strictEqual(row(html, 'Renew the domain'), undefined);
  const { headers } = await post('/tasks/2/toggle?q=the&owner=Omar');
  assert.strictEqual(headers.get('location'), '/?q=the&owner=Omar');
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});

test('search text and task text are escaped', async () => {
  await add({ title: 'plain', owner: '"><b>x' });
  const html = await get(`/?q=${encodeURIComponent('"><script>')}`);
  assert.doesNotMatch(html, /"><(script|b)>/);
});
