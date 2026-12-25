const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');
const { renderPage } = require('../lib/page');
const { createStore } = require('../lib/tasks');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => {
  base = `http://127.0.0.1:${server.address().port}`;
  resolve();
})));
test.after(() => new Promise((resolve) => server.close(resolve)));

const get = (path) => fetch(base + path).then((res) => res.text());
const post = (path, fields = {}) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});
const idOf = (html, title) => html.split('<li ').find((item) => item.includes(`<span class="title">${title}<`)).match(/data-id="(\d+)"/)[1];

test('the page shows the real done count', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('due dates are shown and overdue tasks are marked', () => {
  const html = renderPage(createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'later', due: '2027-01-05' },
  ]).list(), { today: '2026-12-25' });
  assert.match(html, /<li data-id="1" class=" overdue">[\s\S]*Overdue · 2026-12-20/);
  assert.match(html, /<li data-id="2" class="">[\s\S]*Due 2027-01-05/);
});

test('adding with a due date and editing in place persist', async () => {
  const added = await post('/tasks', { title: 'Book the venue', owner: 'Lee', priority: '3', due: '2027-02-01' });
  assert.strictEqual(added.status, 303);
  const id = idOf(await get('/'), 'Book the venue');
  const edited = await post(`/tasks/${id}/edit`, { title: 'Book the hall', owner: 'Omar', priority: '5', due: '', back: '?owner=Omar' });
  assert.strictEqual(edited.headers.get('location'), '/?owner=Omar');
  const html = await get('/?owner=Omar');
  assert.match(html, new RegExp(`data-id="${id}"[^>]*>[\\s\\S]*?Book the hall</span>\\s*<span class="owner">Omar</span>\\s*<span class="priority p5">Urgent`));
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: '', priority: '3' })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x', priority: '3' })).status, 404);
  await post(`/tasks/${id}/delete`);
});

test('deleting shows an undo banner and undo restores the task', async () => {
  const id = idOf(await get('/'), 'Plan the summer party');
  const deleted = await post(`/tasks/${id}/delete`, { back: '?q=party' });
  assert.strictEqual(deleted.headers.get('location'), `/?q=party&deleted=${id}`);
  const after = await get(`/?deleted=${id}`);
  assert.doesNotMatch(after, /<span class="title">Plan the summer party/);
  assert.match(after, /Deleted “Plan the summer party”[\s\S]*action="\/tasks\/\d+\/restore"/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 303);
  const restored = await get(`/?deleted=${id}`);
  assert.match(restored, /<span class="title">Plan the summer party/);
  assert.doesNotMatch(restored, /data-testid="undo"/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 404);
});

test('search and owner filter work together on the page', async () => {
  const html = await get('/?q=the&owner=Dana');
  const shown = [...html.matchAll(/<span class="title">([^<]+)/g)].map((m) => m[1]);
  assert.deepStrictEqual(shown, ['Renew the domain', 'Update the price list']);
  assert.match(html, /Showing 2 of 5/);
  assert.match(html, /<option value="Dana" selected>/);
});

test('the digest route lists the overdue sample task', async () => {
  assert.match(await get('/digest'), /^Overdue:\n- Renew the domain \(Dana, due \d{4}-\d{2}-\d{2}\)/);
});
