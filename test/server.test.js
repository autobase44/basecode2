const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const page = async (path = '/') => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`>${title}</span>`));

test('the page counts the done sample tasks', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('the page marks an overdue task until it is done', async () => {
  await post('/tasks', { title: 'Late task', dueDate: '2020-01-02' });
  const late = rowOf(await page(), 'Late task');
  assert.match(late, /2020-01-02/);
  assert.match(late, /Overdue/);
  const [, id] = late.match(/\/tasks\/(\d+)\/toggle/);
  await post(`/tasks/${id}/toggle`);
  assert.doesNotMatch(rowOf(await page(), 'Late task'), /Overdue/);
  await post(`/tasks/${id}/delete`);
});

test('a task is edited in its row and an empty title is refused', async () => {
  assert.match(await page('/?edit=3'), /action="\/tasks\/3\/edit"[\s\S]*value="Update the price list"/);
  assert.strictEqual((await post('/tasks/3/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/99/edit', { title: 'x' })).status, 404);
  await post('/tasks/3/edit', { title: 'New <prices>', owner: 'Lee', priority: '4', dueDate: '' });
  const edited = rowOf(await page(), 'New &lt;prices&gt;');
  assert.match(edited, />Lee</);
  assert.match(edited, />High</);
});

test('a delete offers an undo that brings the task back', async () => {
  const { headers } = await post('/tasks/1/delete?owner=Dana');
  assert.strictEqual(headers.get('location'), '/?owner=Dana&deleted=1');
  const after = await page(headers.get('location'));
  assert.strictEqual(rowOf(after, 'Renew the domain'), undefined);
  assert.match(after, /action="\/tasks\/1\/restore\?owner=Dana"/);
  await post('/tasks/1/restore');
  assert.ok(rowOf(await page(), 'Renew the domain'));
  assert.strictEqual((await post('/tasks/1/restore')).status, 404);
});

test('search and owner work together and survive an action', async () => {
  const html = await page('/?q=the&owner=Omar');
  assert.ok(rowOf(html, 'Reply to the supplier'));
  assert.ok(rowOf(html, 'Plan the summer party'));
  assert.strictEqual(rowOf(html, 'Renew the domain'), undefined);
  assert.match(html, /1 of 5 done/);
  assert.strictEqual((await post('/tasks/2/toggle?q=the&owner=Omar')).headers.get('location'), '/?q=the&owner=Omar');
  await post('/tasks/2/toggle');
  assert.match(await page('/?q=zzz'), /No tasks match/);
});

test('adding a task drops filters that would hide it', async () => {
  const { headers } = await post('/tasks?q=zzz', { title: 'Visible', owner: 'Lee', dueDate: '2020-01-02' });
  assert.strictEqual(headers.get('location'), '/');
  assert.match(await page('/digest'), /Overdue:\n- Visible \(Lee\), due 2020-01-02/);
});
