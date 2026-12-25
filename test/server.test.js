const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, () => { base = `http://localhost:${server.address().port}`; resolve(); });
}));
test.after(() => server.close());

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li ').find((part) => part.includes(`<span class="title">${title}</span>`));

/** Adds a task and returns its id. */
async function add(fields) {
  assert.strictEqual((await post('/tasks', fields)).status, 303);
  return rowOf(await get('/'), fields.title).match(/\/tasks\/(\d+)\//)[1];
}

test('the top line counts the done tasks', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('only an open task past its due date is marked overdue, on the page and in the digest', async () => {
  const id = await add({ title: 'Late one', due: '2020-01-02' });
  await add({ title: 'Later one', due: '2999-01-02' });
  assert.match(rowOf(await get('/'), 'Late one'), /class="overdue"[^]*2020-01-02/);
  assert.match(rowOf(await get('/'), 'Later one'), /class=""[^]*2999-01-02/);
  assert.match(await get('/digest'), /Overdue:\n- Late one, due 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.match(rowOf(await get('/'), 'Late one'), /class="done"/);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a task is edited in its row, and bad input is refused', async () => {
  const id = await add({ title: 'Draft A', owner: 'Dana' });
  assert.match(await get(`/?edit=${id}`), /class="editing"[^]*name="title" value="Draft A"/);
  await post(`/tasks/${id}/edit`, { title: 'Final A', owner: 'Lee', priority: '4', due: '2999-05-06' });
  assert.match(rowOf(await get('/'), 'Final A'), /Lee[^]*High[^]*2999-05-06/);
  for (const bad of [{ title: ' ', priority: '4' }, { title: 'x', priority: '9' }, { title: 'x', priority: '4', due: '2026-02-30' }]) {
    assert.strictEqual((await post(`/tasks/${id}/edit`, bad)).status, 400);
  }
  assert.ok(rowOf(await get('/'), 'Final A'));
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x', priority: '3' })).status, 404);
});

test('a deleted task can be brought back with undo', async () => {
  const id = await add({ title: 'Delete me' });
  const location = (await post(`/tasks/${id}/delete`)).headers.get('location');
  const page = await get(location);
  assert.strictEqual(rowOf(page, 'Delete me'), undefined);
  assert.match(page, new RegExp(`/tasks/${id}/restore[^]*Undo`));
  await post(`/tasks/${id}/restore`);
  assert.ok(rowOf(await get('/'), 'Delete me'));
  assert.doesNotMatch(await get(location), /Undo/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 404);
});

test('the filters combine and stay on after an action', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.ok(rowOf(html, 'Reply to the supplier'));
  assert.ok(rowOf(html, 'Plan the summer party'));
  assert.strictEqual(rowOf(html, 'Renew the domain'), undefined);
  assert.match(html, /action="\/tasks\/2\/toggle\?q=the&amp;owner=Omar"/);
  assert.strictEqual((await post('/tasks/2/toggle?q=the&owner=Omar')).headers.get('location'), '/?q=the&owner=Omar');
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});

test('adding a task the filter would hide clears the filter', async () => {
  const added = (title) => post('/tasks?q=paint', { title }).then((res) => res.headers.get('location'));
  assert.strictEqual(await added('Paint the wall'), '/?q=paint');
  assert.strictEqual(await added('Buy tea'), '/');
});

test('search text and task fields are escaped', async () => {
  const html = await get(`/?q=${encodeURIComponent('"><script>')}`);
  assert.doesNotMatch(html, /<script>/);
});
