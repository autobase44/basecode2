const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => new Promise((resolve) => { server.close(resolve); }));

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const idOf = (html, title) => html.match(new RegExp(`/tasks/(\\d+)/toggle[^"]*"><button aria-label="Toggle ${title}"`))[1];

test('the page counts done tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked until it is done, on the page and in the digest', async () => {
  await post('/tasks', { title: 'Late one', priority: '1', due: '2020-01-02' });
  const page = await get('/');
  assert.match(page, /<li class="overdue">[^]*?Late one[^]*?<strong>Overdue<\/strong> <time datetime="2020-01-02">/);
  assert.match(await get('/digest'), /^Overdue:\n- Late one, due 2020-01-02/);
  await post(`/tasks/${idOf(page, 'Late one')}/toggle`);
  assert.doesNotMatch(await get('/'), /class="overdue"/);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a row turns into a form and saves the edit', async () => {
  await post('/tasks', { title: 'Tpyo', owner: 'Dana' });
  const id = idOf(await get('/'), 'Tpyo');
  assert.match(await get(`/?edit=${id}`), new RegExp(`action="/tasks/${id}/update"[^]*?value="Tpyo"`));
  assert.strictEqual((await post(`/tasks/${id}/update`, { title: ' ' })).status, 400);
  await post(`/tasks/${id}/update`, { title: 'Typo <b>', owner: 'Lee', priority: '4', due: '' });
  assert.match(await get('/'), /Typo &lt;b&gt;<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p4">High/);
  assert.strictEqual((await post('/tasks/999/update', { title: 'x' })).status, 404);
});

test('a delete offers undo and keeps the filter', async () => {
  await post('/tasks', { title: 'Mistake', owner: 'Dana' });
  const id = idOf(await get('/'), 'Mistake');
  const { headers } = await post(`/tasks/${id}/remove?q=mis&owner=Dana`);
  assert.strictEqual(headers.get('location'), `/?q=mis&owner=Dana&deleted=${id}`);
  const page = await get(headers.get('location'));
  assert.match(page, /Deleted “Mistake”/);
  assert.doesNotMatch(page, /Toggle Mistake/);
  const undone = await post(`/tasks/${id}/restore?q=mis&owner=Dana`);
  assert.strictEqual(undone.headers.get('location'), '/?q=mis&owner=Dana');
  assert.match(await get('/'), /Toggle Mistake/);
});

test('the page shows only the tasks that match both filters', async () => {
  const page = await get('/?q=the&owner=Dana');
  assert.match(page, /Toggle Renew the domain/);
  assert.match(page, /Toggle Update the price list/);
  assert.doesNotMatch(page, /Toggle Reply to the supplier/);
  assert.match(page, /name="q" value="the"/);
  assert.match(page, /<option value="Dana" selected>/);
});
