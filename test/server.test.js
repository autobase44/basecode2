const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../server');
const { createStore } = require('../lib/tasks');

async function withServer(seed, fn) {
  const store = createStore(seed);
  const server = createServer(store, { now: () => '2026-12-25' });
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  try { await fn({ base, post, store }); } finally { server.close(); }
}

test('adding a task with a due date keeps the current filters', () => withServer([], async ({ post, store }) => {
  const res = await post('/tasks', { title: 'late', owner: 'Dana', priority: '4', due: '2026-12-01', return: 'q=la&owner=Dana&x=1' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?q=la&owner=Dana');
  assert.strictEqual(store.get(1).due, '2026-12-01');
}));

test('editing a task saves its new fields', () => withServer([{ title: 'old' }], async ({ post, store }) => {
  const res = await post('/tasks/1/edit', { title: 'new', owner: 'Lee', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  assert.deepStrictEqual(store.get(1), { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: false });
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/9/edit', { title: 'x' })).status, 404);
}));

test('deleting shows an undo that restores the task', () => withServer([{ title: 'drop me' }], async ({ base, post, store }) => {
  const res = await post('/tasks/1/delete', {});
  assert.strictEqual(res.headers.get('location'), '/?deleted=1');
  assert.strictEqual(store.list().length, 0);
  const page = await (await fetch(base + res.headers.get('location'))).text();
  assert.match(page, /Deleted “drop me”/);
  assert.strictEqual((await post('/tasks/1/restore', {})).status, 303);
  assert.strictEqual(store.list()[0].title, 'drop me');
  assert.strictEqual((await post('/tasks/1/restore', {})).status, 404);
}));

test('the page filters by search and owner together, and the digest shows overdue tasks', () => withServer(
  [{ title: 'Renew the domain', owner: 'Dana', due: '2026-12-20' }, { title: 'Renew the lease', owner: 'Omar' }],
  async ({ base }) => {
    const page = await (await fetch(`${base}/?q=renew&owner=Dana`)).text();
    assert.match(page, /Renew the domain/);
    assert.doesNotMatch(page, /Renew the lease/);
    assert.strictEqual(await (await fetch(`${base}/digest`)).text(), 'Overdue:\n- Renew the domain (Dana) - due 2026-12-20');
  },
));
