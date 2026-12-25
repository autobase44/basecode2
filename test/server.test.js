const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../server');
const { createStore } = require('../lib/tasks');

async function start(seed) {
  const store = createStore(seed);
  const server = createServer(store);
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields = {}) => fetch(base + path, {
    method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const get = (path, cookie = '') => fetch(base + path, { headers: { cookie } });
  return { store, server, post, get };
}

test('a task can be edited in place', async (t) => {
  const app = await start([{ title: 'Renew the domain', owner: 'Dana', priority: 5 }]);
  t.after(() => app.server.close());
  const edit = await app.post('/tasks/1/edit', { title: 'Renew both domains', owner: 'Lee', priority: '4', due: '2027-01-02' });
  assert.strictEqual(edit.status, 303);
  assert.strictEqual(edit.headers.get('location'), '/');
  assert.deepStrictEqual(app.store.get(1), { id: 1, title: 'Renew both domains', owner: 'Lee', priority: 4, due: '2027-01-02', done: false });
  assert.strictEqual((await app.post('/tasks/1/edit', { title: '', priority: '4' })).status, 400);
  assert.strictEqual((await app.post('/tasks/9/edit', { title: 'x', priority: '3' })).status, 404);
});

test('deleting offers a one-time undo that brings the task back', async (t) => {
  const app = await start([{ title: 'Keep' }, { title: 'Reply' }]);
  t.after(() => app.server.close());

  const del = await app.post('/tasks/2/delete');
  assert.strictEqual(del.headers.get('location'), '/');
  const cookie = del.headers.get('set-cookie').split(';')[0];
  assert.strictEqual(cookie, 'deleted=2');

  const page = await app.get('/', cookie);
  const html = await page.text();
  assert.match(html, /Deleted “Reply”[\s\S]*action="\/tasks\/2\/restore"/);
  assert.doesNotMatch(html, /data-id="2"/);
  assert.match(page.headers.get('set-cookie'), /^deleted=; .*Max-Age=0/);

  assert.strictEqual((await app.post('/tasks/2/restore')).status, 303);
  const restored = await (await app.get('/', cookie)).text();
  assert.match(restored, /data-id="2"/);
  assert.doesNotMatch(restored, /Deleted “/);
  assert.strictEqual((await app.post('/tasks/2/restore')).status, 404);
});

test('a task can be added with a due date and shows up in the digest when overdue', async (t) => {
  const app = await start([]);
  t.after(() => app.server.close());
  await app.post('/tasks', { title: 'Book venue', owner: 'Omar', priority: '2', due: '2020-02-01' });
  assert.strictEqual(app.store.get(1).due, '2020-02-01');
  assert.strictEqual(await (await app.get('/digest')).text(), 'Overdue:\n- Book venue (Omar), due 2020-02-01');
});
