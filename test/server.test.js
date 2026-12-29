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
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`>${title}</span>`));

/** Adds a task over HTTP and returns its id. */
async function addTask(fields) {
  assert.strictEqual((await post('/tasks', fields)).status, 303);
  return rowOf(await get('/'), fields.title).match(/\/tasks\/(\d+)\//)[1];
}

test('the page counts the done sample tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task stands out on the page until it is done, and is in the digest', async () => {
  const id = await addTask({ title: 'Late', priority: 1, due: '2020-01-02' });
  await addTask({ title: 'Later', due: '2999-01-02' });
  const html = await get('/');
  assert.match(rowOf(html, 'Late'), /class="overdue"[^]*Overdue[^]*2020-01-02/);
  assert.match(rowOf(html, 'Later'), /2999-01-02/);
  assert.doesNotMatch(rowOf(html, 'Later'), /overdue/i);
  assert.match(await get('/digest'), /Overdue:\n- Late, due 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.doesNotMatch(rowOf(await get('/'), 'Late'), /overdue/i);
  assert.doesNotMatch(await get('/digest'), /Late/);
});

test('a task is edited in its row, and an invalid edit is refused', async () => {
  const id = await addTask({ title: 'Draft', owner: 'Dana' });
  assert.match(await get(`/?edit=${id}`), /name="title" aria-label="Title" value="Draft"/);
  const saved = await post(`/tasks/${id}/edit?q=fin&owner=Lee`, { title: 'Final "v2"', owner: 'Lee', priority: 5, due: '2999-05-06' });
  assert.strictEqual(saved.headers.get('location'), '/?q=fin&owner=Lee');
  const row = rowOf(await get('/'), 'Final &quot;v2&quot;');
  assert.match(row, /Lee[^]*Urgent[^]*2999-05-06/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ' })).status, 400);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: 'x', due: '2026-02-30' })).status, 400);
  assert.strictEqual(rowOf(await get('/'), 'Final &quot;v2&quot;'), row);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a deleted task can be undone, keeping the filter', async () => {
  const id = await addTask({ title: 'Mistake', owner: 'Lee' });
  const before = rowOf(await get('/'), 'Mistake');
  const location = (await post(`/tasks/${id}/delete?owner=Lee`)).headers.get('location');
  assert.strictEqual(location, `/?owner=Lee&deleted=${id}`);
  const html = await get(location);
  assert.strictEqual(rowOf(html, 'Mistake'), undefined);
  assert.match(html, new RegExp(`/tasks/${id}/restore\\?owner=Lee`));
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 303);
  assert.strictEqual(rowOf(await get('/'), 'Mistake'), before);
  assert.doesNotMatch(await get(location), /Undo/);
});

test('the page combines the search and the owner filter and escapes the search', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain') && rowOf(html, 'Update the price list'));
  assert.ok(!rowOf(html, 'Reply to the supplier'));
  assert.match(html, /value="the"/);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(await get('/?q=%22%3E%3Cscript%3E'), /value="&quot;&gt;&lt;script&gt;"[^]*No tasks match/);
});
