const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the sample list shows one done task', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('add, edit, delete and undo through the forms, keeping the filter', async () => {
  let res = await post('/tasks', { title: 'Book a venue', owner: 'Lee', priority: '4', due: '2020-01-01', back: '/?owner=Lee' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Lee');
  const id = (await page('?q=venue')).match(/data-id="(\d+)"/)[1];
  assert.match(await page(), /class="overdue"/);
  assert.match(await fetch(`${base}/digest`).then((r) => r.text()), /Overdue:\n- Book a venue \(Lee, due 2020-01-01\)/);

  res = await post(`/tasks/${id}/edit`, { title: 'Book the venue', owner: 'Omar', priority: '5', due: '', back: '/' });
  assert.strictEqual(res.status, 303);
  const edited = await page('?q=book&owner=Omar');
  assert.match(edited, /value="Book the venue"/);
  assert.match(edited, /<option value="5" selected>Urgent/);

  res = await post(`/tasks/${id}/delete`, { back: '/?q=book' });
  assert.strictEqual(res.headers.get('location'), `/?q=book&deleted=${id}`);
  const afterDelete = await page(`?deleted=${id}`);
  assert.doesNotMatch(afterDelete, /value="Book the venue"/);
  assert.match(afterDelete, new RegExp(`action="/tasks/${id}/restore"`));

  await post(`/tasks/${id}/restore`, { back: '/' });
  assert.match(await page(), /value="Book the venue"/);
  await post(`/tasks/${id}/delete`, {});
});

test('bad input is rejected and outside redirects are ignored', async () => {
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks/999/delete', {})).status, 404);
  assert.strictEqual((await post('/tasks/1/toggle', { back: '//evil.example' })).headers.get('location'), '/');
  await post('/tasks/1/toggle', {});
});
