const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../server');
const { createStore } = require('../lib/tasks');

async function withServer(seed, run) {
  const server = createServer(createStore(seed));
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
  const page = (path = '/', cookie = '') => fetch(base + path, { headers: cookie ? { cookie } : {} }).then((res) => res.text());
  try { await run({ post, page }); } finally { server.close(); }
}

test('adding a task with a due date shows it', () => withServer([], async ({ post, page }) => {
  const res = await post('/tasks', { title: 'File taxes', owner: 'Dana', priority: '4', due: '2000-01-01' });
  assert.strictEqual(res.status, 303);
  const html = await page();
  assert.match(html, /value="2000-01-01"/);
  assert.match(html, /Overdue/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'nope' })).status, 400);
}));

test('editing a task saves its title, owner, priority and due date', () => withServer([{ title: 'old', owner: 'Dana' }], async ({ post, page }) => {
  const res = await post('/tasks/1/edit', { title: 'renamed', owner: 'Lee', priority: '5', due: '', back: '?owner=Dana' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  const html = await page();
  assert.match(html, /value="renamed"/);
  assert.match(html, /value="Lee"/);
  assert.match(html, /<option value="5" selected>Urgent/);
  assert.strictEqual((await post('/tasks/1/edit', { title: '', priority: '3' })).status, 400);
  assert.strictEqual((await post('/tasks/9/edit', { title: 'x', priority: '3' })).status, 404);
}));

test('deleting shows an undo that brings the task back', () => withServer([{ title: 'keep' }, { title: 'drop' }], async ({ post, page }) => {
  const res = await post('/tasks/2/delete', { back: '?q=d' });
  assert.strictEqual(res.headers.get('location'), '/?q=d');
  const cookie = res.headers.get('set-cookie').split(';')[0];
  assert.strictEqual(cookie, 'undo=2');
  const html = await page('/', cookie);
  assert.match(html, /Deleted “drop”/);
  assert.doesNotMatch(html, /value="drop"/);
  assert.doesNotMatch(await page('/'), /Deleted “drop”/, 'other browsers get no undo offer');
  const restored = await post('/tasks/2/restore', {});
  assert.strictEqual(restored.status, 303);
  assert.match(restored.headers.get('set-cookie'), /^undo=; Max-Age=0/);
  const after = await page('/', cookie);
  assert.match(after, /value="drop"/);
  assert.doesNotMatch(after, /Deleted “drop”/);
}));

test('the list filters by search text and owner together', () => withServer([
  { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay supplier', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' },
], async ({ page }) => {
  const html = await page('/?q=pay&owner=Dana');
  assert.match(html, /value="Pay rent"/);
  assert.doesNotMatch(html, /value="Pay supplier"|value="Call bank"/);
  assert.match(html, /<option value="Dana" selected>/);
}));

test('the digest route includes overdue tasks', () => withServer([{ title: 'late', priority: 1, due: '2000-01-01' }], async ({ page }) => {
  assert.strictEqual(await page('/digest'), 'Overdue:\n- late, due 2000-01-01');
}));
