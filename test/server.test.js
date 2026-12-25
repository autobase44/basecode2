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
/** The row of a task on the page, or undefined. */
const row = (html, title) => html.split('<li ').slice(1).map((part) => part.split('</li>')[0])
  .find((part) => part.includes(`<span class="title">${title}</span>`));
const idOf = (html, title) => row(html, title).match(/id="task-(\d+)"/)[1];

test('the page counts the done sample task', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked on the page and in the digest until it is done', async () => {
  await post('/tasks', { title: 'Old bill', owner: 'Dana', priority: '1', due: '2020-01-02' });
  let html = await get('/');
  assert.match(row(html, 'Old bill'), /class="overdue"/);
  assert.match(row(html, 'Old bill'), /Overdue: Jan 2, 2020/);
  assert.match(await get('/digest'), /- Old bill \(Dana\) - overdue/);
  await post(`/tasks/${idOf(html, 'Old bill')}/toggle`);
  html = await get('/');
  assert.match(row(html, 'Old bill'), /class="done"/);
  assert.match(row(html, 'Old bill'), /Due Jan 2, 2020/);
  assert.doesNotMatch(await get('/digest'), /Old bill/);
});

test('a task is edited in its row', async () => {
  const form = await get('/?edit=3');
  assert.match(form, /action="\/tasks\/3\/edit"/);
  assert.match(form, /value="Update the price list"/);
  await post('/tasks/3/edit', { title: 'Raise <prices>', owner: 'Lee', priority: '4', due: '' });
  const edited = row(await get('/'), 'Raise &lt;prices&gt;');
  assert.match(edited, /Lee/);
  assert.match(edited, /High/);
  assert.strictEqual((await post('/tasks/3/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a deleted task comes back with undo, and the filter stays on', async () => {
  const response = await post('/tasks/5/delete?q=party&owner=Omar');
  assert.strictEqual(response.headers.get('location'), '/?q=party&owner=Omar&deleted=5');
  const html = await get(response.headers.get('location'));
  assert.match(html, /Deleted “Plan the summer party”/);
  assert.strictEqual(row(html, 'Plan the summer party'), undefined);
  const undone = await post('/tasks/5/restore?q=party&owner=Omar');
  assert.strictEqual(undone.headers.get('location'), '/?q=party&owner=Omar');
  assert.ok(row(await get('/'), 'Plan the summer party'));
  assert.strictEqual((await post('/tasks/5/restore')).status, 404);
});

test('search and owner work together, and adding a task never hides it', async () => {
  const html = await get('/?q=re&owner=Omar');
  assert.ok(row(html, 'Reply to the supplier'));
  assert.strictEqual(row(html, 'Renew the domain'), undefined);
  assert.strictEqual(row(html, 'Plan the summer party'), undefined);
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
  const kept = await post('/tasks?q=re&owner=Omar', { title: 'Review', owner: 'Omar' });
  assert.strictEqual(kept.headers.get('location'), '/?q=re&owner=Omar');
  const cleared = await post('/tasks?q=re&owner=Omar', { title: 'Other', owner: 'Dana' });
  assert.strictEqual(cleared.headers.get('location'), '/');
});
