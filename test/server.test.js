const test = require('node:test');
const assert = require('node:assert');
const { server, store } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => new Promise((resolve) => server.close(resolve)));

const post = (path, fields) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});

test('the home page shows the real done count', async () => {
  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /1 of 5 done, 4 open/);
});

test('adding a task with a due date stores it', async () => {
  const res = await post('/tasks', { title: 'Pay invoice', owner: 'Lee', priority: '4', due: '2020-01-01' });
  assert.strictEqual(res.status, 303);
  const task = store.list().find((entry) => entry.title === 'Pay invoice');
  assert.strictEqual(task.due, '2020-01-01');
  assert.match(await (await fetch(`${base}/digest`)).text(), /Overdue:\n- Pay invoice \(Lee\), due 2020-01-01/);
  store.remove(task.id);
});

test('editing a task saves it and keeps the filter', async () => {
  const res = await post('/tasks/3/edit', { title: 'Update prices', owner: 'Omar', priority: '5', due: '', return: '?q=up&owner=Dana' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?q=up&owner=Dana');
  assert.deepStrictEqual({ ...store.get(3) }, { id: 3, title: 'Update prices', owner: 'Omar', priority: 5, due: '', done: false });
  assert.strictEqual((await post('/tasks/3/edit', { title: '', priority: '3' })).status, 400);
  store.update(3, { title: 'Update the price list', owner: 'Dana', priority: 3 });
});

test('deleting a task offers an undo that restores it', async () => {
  const res = await post('/tasks/2/delete', {});
  assert.strictEqual(res.headers.get('location'), '/?deleted=2');
  const html = await (await fetch(`${base}/?deleted=2`)).text();
  assert.match(html, /Deleted “Reply to the supplier”/);
  assert.strictEqual(store.get(2), null);
  assert.strictEqual((await post('/tasks/2/restore', {})).status, 303);
  assert.strictEqual(store.get(2).title, 'Reply to the supplier');
  assert.strictEqual((await post('/tasks/2/restore', {})).status, 404);
});

test('search and owner filter work together on the page', async () => {
  const html = await (await fetch(`${base}/?q=the&owner=Dana`)).text();
  assert.match(html, /Renew the domain/);
  assert.match(html, /Update the price list/);
  assert.doesNotMatch(html, /Reply to the supplier/);
  assert.doesNotMatch(html, /Plan the summer party/);
});
