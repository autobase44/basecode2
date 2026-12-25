const test = require('node:test');
const assert = require('node:assert');
const { server, store } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });

test('the sample list counts one task done', async () => {
  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /1 of 5 done, 4 open/);
});

test('add, edit, delete and undo over HTTP keep the filters', async () => {
  let res = await post('/tasks', { title: 'Book venue', owner: 'Lee', priority: '3', due: '2020-01-01', back: '/?owner=Lee' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Lee');
  const task = store.list().find((entry) => entry.title === 'Book venue');
  assert.strictEqual(task.due, '2020-01-01');

  res = await post(`/tasks/${task.id}/edit`, { title: 'Book the venue', owner: 'Omar', priority: '5', due: '2020-01-01', back: '/' });
  assert.strictEqual(res.status, 303);
  assert.deepStrictEqual({ ...store.get(task.id) }, { ...task, title: 'Book the venue', owner: 'Omar', priority: 5 });
  assert.strictEqual((await post(`/tasks/${task.id}/edit`, { title: '', priority: '5' })).status, 400);

  assert.match(await (await fetch(`${base}/digest`)).text(), /Overdue:\n- Book the venue \(Omar, due 2020-01-01\)/);

  res = await post(`/tasks/${task.id}/delete`, { back: '/?q=book' });
  assert.strictEqual(res.headers.get('location'), `/?q=book&deleted=${task.id}`);
  assert.match(await (await fetch(base + res.headers.get('location'))).text(), /Deleted “Book the venue”/);
  res = await post(`/tasks/${task.id}/restore`, { back: '/?q=book' });
  assert.strictEqual(res.headers.get('location'), '/?q=book');
  assert.ok(store.get(task.id));
  assert.strictEqual((await post('/tasks/999/delete', {})).status, 404);
});

test('a redirect never leaves the site', async () => {
  const res = await post('/tasks/1/toggle', { back: '//evil.example/' });
  assert.strictEqual(res.headers.get('location'), '/');
  await post('/tasks/1/toggle', {});
});
