const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  base = `http://localhost:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const rows = (html) => html.match(/<li[\s\S]*?<\/li>/g) || [];
const rowOf = (html, title) => rows(html).find((row) => row.includes(`<span class="title">${title}</span>`));
const idOf = (row) => row.match(/\/tasks\/(\d+)\//)[1];

/** Adds a task, runs the check with its id and removes the task again. */
async function withTask(form, check) {
  await post('/tasks', form);
  const id = idOf(rowOf(await get('/'), form.title));
  try { await check(id); } finally { await post(`/tasks/${id}/delete`); }
}

test('the page counts the done tasks and follows a toggle', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('an overdue task is marked and a future one only shows its date', async () => {
  await withTask({ title: 'Late', due: '2020-01-02' }, async (id) => {
    const late = rowOf(await get('/'), 'Late');
    assert.match(late, /class="overdue"/);
    assert.match(late, /Overdue[\s\S]*2 Jan 2020/);
    await post(`/tasks/${id}/toggle`);
    assert.doesNotMatch(rowOf(await get('/'), 'Late'), /overdue/i);
  });
  await withTask({ title: 'Later', due: '2999-01-02' }, async () => {
    const later = rowOf(await get('/'), 'Later');
    assert.match(later, /Due <time datetime="2999-01-02">2 Jan 2999/);
    assert.doesNotMatch(later, /overdue/i);
  });
  assert.strictEqual((await post('/tasks', { title: 'Bad', due: '2026-02-30' })).status, 400);
});

test('a task is edited in its own row', async () => {
  await withTask({ title: 'Draft', owner: 'Dana' }, async (id) => {
    const editing = rows(await get(`/?edit=${id}`)).filter((row) => row.includes('class="editing"'));
    assert.strictEqual(editing.length, 1);
    assert.match(editing[0], /value="Draft"/);
    const saved = await post(`/tasks/${id}/edit?owner=Dana`, { title: 'Final', owner: 'Lee', priority: '5', due: '' });
    assert.strictEqual(saved.headers.get('location'), '/?owner=Dana');
    assert.match(rowOf(await get('/'), 'Final'), /Lee[\s\S]*Urgent/);
    assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ' })).status, 400);
    assert.ok(rowOf(await get('/'), 'Final'));
  });
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('a deleted task can be undone from the page', async () => {
  const before = await get('/');
  const response = await post('/tasks/2/delete?q=reply');
  assert.strictEqual(response.headers.get('location'), '/?q=reply&deleted=2');
  const after = await get('/?deleted=2');
  assert.strictEqual(rowOf(after, 'Reply to the supplier'), undefined);
  assert.match(after, /action="\/tasks\/2\/restore"[\s\S]*Undo/);
  await post('/tasks/2/restore');
  assert.strictEqual(await get('/'), before);
  assert.doesNotMatch(await get('/?deleted=2'), /Undo/);
  assert.strictEqual((await post('/tasks/2/restore')).status, 404);
});

test('search and owner filter work together and survive an action', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.deepStrictEqual(rows(html).map(idOf), ['1', '3']);
  assert.deepStrictEqual(rows(await get('/?q=price&owner=Dana')).map(idOf), ['3']);
  assert.match(await get('/?q=price&owner=Omar'), /No tasks match/);
  assert.match(html, /action="\/tasks\/1\/toggle\?q=the&amp;owner=Dana"/);
  assert.match(html, /1 of 5 done/);
});

test('adding a task clears a filter that would hide it', async () => {
  const hidden = await post('/tasks?owner=Dana', { title: 'Hidden', owner: 'Lee' });
  assert.strictEqual(hidden.headers.get('location'), '/');
  const visible = await post('/tasks?owner=Dana', { title: 'Visible', owner: 'Dana' });
  assert.strictEqual(visible.headers.get('location'), '/?owner=Dana');
  const html = await get('/');
  for (const title of ['Hidden', 'Visible']) await post(`/tasks/${idOf(rowOf(html, title))}/delete`);
});

test('text from people is escaped everywhere it is shown', async () => {
  const nasty = '"><script>x</script>';
  await post('/tasks', { title: nasty, owner: nasty });
  const id = Math.max(...rows(await get('/')).map(idOf).map(Number));
  const pages = [await get(`/?edit=${id}`), await get(`/?${new URLSearchParams({ q: nasty, owner: nasty })}`)];
  await post(`/tasks/${id}/delete`);
  pages.push(await get(`/?deleted=${id}`));
  pages.forEach((html) => assert.doesNotMatch(html, /<script>/));
});

test('the digest page includes an overdue task', async () => {
  await withTask({ title: 'Late', owner: 'Lee', priority: '1', due: '2020-01-02' }, async () => {
    assert.match(await get('/digest'), /- Late \(Lee\) - overdue, was due 2020-01-02/);
  });
});
