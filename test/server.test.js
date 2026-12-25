const test = require('node:test');
const assert = require('node:assert');
const { server, store } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, fields) => fetch(base + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields) });
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the home page counts one of the five sample tasks as done', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('adding a task with a due date shows the date', async () => {
  const res = await post('/tasks', { title: 'Book the venue', owner: 'Lee', priority: '3', due: '2020-01-01' });
  assert.strictEqual(res.status, 303);
  const task = store.list().find((entry) => entry.title === 'Book the venue');
  assert.match(await page(), new RegExp(`data-id="${task.id}">[\\s\\S]*?Due 2020-01-01[\\s\\S]*?Overdue`));
  store.remove(task.id);
});

test('editing a task saves the new title, owner and priority and keeps the filter', async () => {
  const task = store.add({ title: 'Draft', owner: 'Lee', priority: 2 });
  const res = await post(`/tasks/${task.id}/edit`, { title: 'Final', owner: 'Dana', priority: '5', due: '', back: '?owner=Dana' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  assert.deepStrictEqual([task.title, task.owner, task.priority], ['Final', 'Dana', 5]);
  assert.strictEqual((await post(`/tasks/${task.id}/edit`, { title: ' ' })).status, 400);
  store.remove(task.id);
});

test('deleting a task offers an undo that brings it back', async () => {
  const task = store.add({ title: 'Throwaway' });
  const res = await post(`/tasks/${task.id}/delete`, {});
  assert.strictEqual(res.headers.get('location'), `/?deleted=${task.id}`);
  const html = await page(`?deleted=${task.id}`);
  assert.match(html, /Deleted “Throwaway”\. <button>Undo<\/button>/);
  assert.doesNotMatch(html, /<span class="title">Throwaway/);
  assert.strictEqual((await post(`/tasks/${task.id}/restore`, {})).status, 303);
  assert.match(await page(), /<span class="title">Throwaway/);
  store.remove(task.id);
});

test('search and owner filter work together on the page', async () => {
  const html = await page('?q=the&owner=Omar');
  const shown = [...html.matchAll(/<span class="title">([^<]+)/g)].map((match) => match[1]);
  assert.deepStrictEqual(shown, ['Reply to the supplier', 'Plan the summer party']);
});

test('the digest shows the overdue sample task', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n- Renew the domain \(Dana\), due \d{4}-\d{2}-\d{2}/);
});

test('an unknown task gives 404', async () => {
  assert.strictEqual((await post('/tasks/999/delete', {})).status, 404);
});
