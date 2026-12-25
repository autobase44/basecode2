const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li ').slice(1).find((row) => row.includes(`<span class="title">${title}</span>`));
const add = async (form) => {
  assert.strictEqual((await post('/tasks', form)).status, 303);
  return rowOf(await get('/'), form.title).match(/data-task="(\d+)"/)[1];
};

test('the page shows the real done count and follows a toggle', async () => {
  assert.match(await get('/'), />1 of 5 done, 4 open</);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), />2 of 5 done, 3 open</);
  await post('/tasks/1/toggle');
});

test('the page shows due dates and marks only open past ones as overdue', async () => {
  const id = await add({ title: 'Late', due: '2000-01-02' });
  await add({ title: 'Later', due: '2999-01-02' });
  let html = await get('/');
  assert.match(rowOf(html, 'Late'), /class="overdue"[\s\S]*2 Jan 2000[\s\S]*Overdue/);
  assert.match(rowOf(html, 'Later'), /2 Jan 2999/);
  assert.doesNotMatch(rowOf(html, 'Later'), /overdue/i);
  assert.match(await get('/digest'), /Overdue:\n- Late, due 2000-01-02/);
  await post(`/tasks/${id}/toggle`);
  html = await get('/');
  assert.doesNotMatch(rowOf(html, 'Late'), /overdue/i);
  assert.strictEqual((await post('/tasks', { title: 'Bad', due: '2026-02-30' })).status, 400);
});

test('a task is edited in its row and the filters are kept', async () => {
  const id = await add({ title: 'Draft', owner: 'Kim', priority: 2 });
  assert.match(await get(`/?edit=${id}`), /name="title"[^>]*value="Draft"/);
  const saved = await post(`/tasks/${id}/edit?q=final&owner=Lee`, { title: 'Final', owner: 'Lee', priority: 5, due: '' });
  assert.strictEqual(saved.headers.get('location'), '/?q=final&owner=Lee');
  assert.match(rowOf(await get('/'), 'Final'), /Lee[\s\S]*Urgent/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ', priority: 5 })).status, 400);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x', priority: 5 })).status, 404);
});

test('a deleted task leaves the page and undo brings it back', async () => {
  const id = await add({ title: 'Oops', owner: 'Kim' });
  const before = rowOf(await get('/'), 'Oops');
  const { headers } = await post(`/tasks/${id}/delete?owner=Kim`);
  assert.strictEqual(headers.get('location'), `/?owner=Kim&deleted=${id}`);
  const html = await get(headers.get('location'));
  assert.strictEqual(rowOf(html, 'Oops'), undefined);
  assert.match(html, new RegExp(`action="/tasks/${id}/restore\\?owner=Kim"`));
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 303);
  assert.strictEqual(rowOf(await get('/'), 'Oops'), before);
  assert.strictEqual((await post('/tasks/999/delete')).status, 404);
});

test('search and owner work together in the address', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain') && rowOf(html, 'Update the price list'));
  assert.strictEqual(rowOf(html, 'Reply to the supplier'), undefined);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(await get('/?q=supplier&owner=Dana'), /No tasks match\./);
  assert.doesNotMatch(await get('/?q=%22%3E%3Cscript%3E'), /<script>/);
});
