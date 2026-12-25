const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  base = `http://localhost:${server.address().port}`;
});
test.after(() => {
  server.close();
  server.closeAllConnections();
});

const page = async (path = '/') => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`>${title}<`));

/** Adds a task and returns its id. */
async function add(fields) {
  assert.strictEqual((await post('/tasks', fields)).status, 303);
  return rowOf(await page(), fields.title).match(/id="task-(\d+)"/)[1];
}

test('the page shows the real done count and follows a toggle', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await page(), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('the page shows due dates and marks overdue tasks', async () => {
  await add({ title: 'Late one', due: '2020-01-02' });
  await add({ title: 'Later one', due: '2999-01-02' });
  const html = await page();
  assert.match(rowOf(html, 'Late one'), /class="overdue"[\s\S]*Overdue[\s\S]*2020-01-02/);
  assert.match(rowOf(html, 'Later one'), /Due <time datetime="2999-01-02">/);
  assert.doesNotMatch(rowOf(html, 'Later one'), /overdue/i);
  assert.match(await page('/digest'), /Overdue:\n- Late one, due 2020-01-02/);
});

test('a task is edited in its row and an invalid edit is refused', async () => {
  const id = await add({ title: 'Draft', owner: 'Lee', due: '2999-01-02' });
  assert.match(await page(`/?edit=${id}`), new RegExp(`action="/tasks/${id}/edit"[\\s\\S]*value="Draft"[\\s\\S]*value="Lee"`));
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: '', owner: 'Lee', priority: 3 })).status, 400);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: 'Final', owner: 'Omar', priority: 5, due: '' })).status, 303);
  const row = rowOf(await page(), 'Final');
  assert.match(row, /Omar[\s\S]*Urgent/);
  assert.doesNotMatch(row, /2999/);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a delete offers an undo that brings the task back', async () => {
  const id = await add({ title: 'Mistake', owner: 'Dana' });
  const { headers } = await post(`/tasks/${id}/delete?owner=Dana`);
  assert.strictEqual(headers.get('location'), `/?owner=Dana&deleted=${id}`);
  const html = await page(headers.get('location'));
  assert.strictEqual(rowOf(html, 'Mistake'), undefined);
  assert.match(html, new RegExp(`action="/tasks/${id}/restore\\?owner=Dana"[\\s\\S]*Undo`));
  await post(`/tasks/${id}/restore`);
  assert.ok(rowOf(await page(), 'Mistake'));
  assert.doesNotMatch(await page(`/?deleted=${id}`), /Undo/);
});

test('search and owner filter the page together and survive an action', async () => {
  const html = await page('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain'));
  assert.ok(rowOf(html, 'Update the price list'));
  assert.strictEqual(rowOf(html, 'Reply to the supplier'), undefined);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(html, /of \d+ done/);
  const toggled = await post('/tasks/1/toggle?q=the&owner=Dana');
  assert.strictEqual(toggled.headers.get('location'), '/?q=the&owner=Dana');
  await post('/tasks/1/toggle');
  assert.match(await page('/?q=nothing-like-this'), /No tasks match your filters/);
});

test('text from people is escaped everywhere it is shown', async () => {
  const id = await add({ title: 'Plain', owner: '"><script>x' });
  await post(`/tasks/${id}/edit`, { title: '"><script>y' });
  for (const path of ['/', `/?edit=${id}`, '/?q="><script>z&owner="><script>x']) {
    assert.doesNotMatch(await page(path), /<script>/);
  }
  const { headers } = await post(`/tasks/${id}/delete`);
  assert.doesNotMatch(await page(headers.get('location')), /<script>/);
});
