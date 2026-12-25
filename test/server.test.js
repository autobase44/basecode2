const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, form = {}) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(form),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});
const page = (path = '/') => fetch(base + path).then((res) => res.text());

test('the sample tasks show one done task', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('add, edit, delete and undo over HTTP, keeping the filter', async () => {
  const added = await post('/tasks', { title: 'Book the venue', owner: 'Kim', priority: '4', due: '2020-01-01' });
  assert.strictEqual(added.status, 303);
  const id = (await page()).match(/\/tasks\/(\d+)\/toggle"><button aria-label="Toggle Book the venue"/)[1];
  assert.match(await page(), /Overdue · due 2020-01-01/);
  assert.match(await fetch(`${base}/digest`).then((res) => res.text()), /Overdue:\n[\s\S]*- Book the venue \(Kim, due 2020-01-01\)/);

  const edited = await post(`/tasks/${id}/edit?owner=Kim`, { title: 'Book the hall', owner: 'Kim', priority: '2', due: '' });
  assert.strictEqual(edited.headers.get('location'), '/?owner=Kim');
  const html = await page('/?owner=Kim');
  assert.match(html, /Book the hall/);
  assert.match(html, /Showing 1 of 6/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ' })).status, 400);

  const removed = await post(`/tasks/${id}/delete?q=hall`);
  assert.strictEqual(removed.headers.get('location'), `/?q=hall&deleted=${id}`);
  const after = await page(`/?deleted=${id}`);
  assert.match(after, /Deleted “Book the hall”/);
  assert.doesNotMatch(after, /<span class="title">Book the hall/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 303);
  assert.match(await page(), /Book the hall/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 404);
});
