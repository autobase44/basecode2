const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../server');
const { createStore } = require('../lib/tasks');

async function withApp(fn) {
  const store = createStore([{ title: 'Renew the domain', owner: 'Dana', priority: 5 }, { title: 'Reply', owner: 'Omar' }]);
  const app = createApp(store, { today: () => '2026-06-01' }).listen(0);
  const base = `http://127.0.0.1:${app.address().port}`;
  const post = (path, form = {}, referer = `${base}/`) => fetch(base + path, {
    method: 'POST', redirect: 'manual', body: new URLSearchParams(form), headers: { referer },
  });
  try {
    await fn({ base, post, store });
  } finally {
    app.close();
  }
}

test('editing a task saves the new values and keeps the current filter', () => withApp(async ({ base, post, store }) => {
  const res = await post('/tasks/1/edit', { title: 'Renew it', owner: 'Lee', priority: '2', due: '2026-05-01' }, `${base}/?q=renew&owner=Dana`);
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?q=renew&owner=Dana');
  assert.deepStrictEqual(store.list()[0], { id: 1, title: 'Renew it', owner: 'Lee', priority: 2, due: '2026-05-01', done: false });
  assert.strictEqual((await post('/tasks/1/edit', { title: '' })).status, 400);
  assert.strictEqual((await post('/tasks/9/edit', { title: 'x' })).status, 404);
}));

test('deleting a task offers an undo that restores it', () => withApp(async ({ base, post, store }) => {
  const res = await post('/tasks/2/delete');
  assert.strictEqual(res.headers.get('location'), '/?undo=2');
  assert.strictEqual(store.list().length, 1);
  assert.match(await (await fetch(`${base}/?undo=2`)).text(), /Deleted “Reply”/);
  await post('/tasks/2/restore');
  assert.strictEqual(store.list().length, 2);
  assert.doesNotMatch(await (await fetch(`${base}/?undo=2`)).text(), /Deleted/);
}));

test('a task added with a due date shows in the digest when overdue', () => withApp(async ({ base, post }) => {
  await post('/tasks', { title: 'File taxes', owner: 'Dana', priority: '3', due: '2026-04-15' });
  const text = await (await fetch(`${base}/digest`)).text();
  assert.match(text, /^Overdue:\n- File taxes \(Dana, due 2026-04-15\)/);
}));

test('the page filters by search and owner together', () => withApp(async ({ base }) => {
  const html = await (await fetch(`${base}/?q=re&owner=Omar`)).text();
  assert.match(html, /value="Reply"/);
  assert.doesNotMatch(html, /value="Renew the domain"/);
}));
