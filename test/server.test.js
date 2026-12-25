const test = require('node:test');
const assert = require('node:assert');
const { server, store } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });

test('editing, deleting and undoing go through the routes and keep the filter', async () => {
  const add = await post('/tasks', { title: 'Server test task', owner: 'Tess', priority: '2', due: '2020-01-01' });
  assert.strictEqual(add.status, 303);
  const task = store.list().find((entry) => entry.title === 'Server test task');
  assert.strictEqual(task.due, '2020-01-01');

  const edit = await post(`/tasks/${task.id}/edit`, { title: 'Edited task', owner: 'Tess', priority: '4', due: '', back: 'owner=Tess' });
  assert.strictEqual(edit.headers.get('location'), '/?owner=Tess');
  assert.strictEqual(task.title, 'Edited task');
  assert.strictEqual(task.priority, 4);

  const del = await post(`/tasks/${task.id}/delete`, { back: 'q=edited&owner=Tess' });
  assert.strictEqual(del.headers.get('location'), `/?q=edited&owner=Tess&undo=${task.id}`);
  assert.ok(!store.list().includes(task));
  assert.match(await (await fetch(base + del.headers.get('location'))).text(), /Deleted “Edited task”/);

  assert.strictEqual((await post(`/tasks/${task.id}/restore`, {})).status, 303);
  assert.ok(store.list().includes(task));
  store.remove(task.id);
});

test('the digest route lists the overdue sample task', async () => {
  const text = await (await fetch(`${base}/digest`)).text();
  assert.match(text, /^Overdue:\n- Reply to the supplier \(Omar\), due \d{4}-\d{2}-\d{2}/);
});
