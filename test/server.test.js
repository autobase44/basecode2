const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const get = async (path = '/') => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const rowOf = (html, title) => html.split('<li').find((part) => part.includes(`<span class="title">${title}</span>`));
const idOf = (html, title) => rowOf(html, title).match(/\/tasks\/(\d+)\//)[1];
const addTask = async (fields) => {
  await post('/tasks', fields);
  return idOf(await get(), fields.title);
};

test('the page shows the real count of done tasks', async () => {
  assert.match(await get(), /1 of 5 done, 4 open/);
});

test('the page shows due dates and marks only open overdue tasks', async () => {
  const id = await addTask({ title: 'Late', due: '2000-01-01' });
  await addTask({ title: 'Later', due: '2999-01-01' });
  let html = await get();
  assert.match(rowOf(html, 'Late'), /2000-01-01/);
  assert.match(rowOf(html, 'Late'), /Overdue/);
  assert.match(rowOf(html, 'Later'), /2999-01-01/);
  assert.doesNotMatch(rowOf(html, 'Later'), /Overdue/);
  assert.match(await get('/digest'), /- Late, overdue since 2000-01-01/);
  await post(`/tasks/${id}/toggle`);
  html = await get();
  assert.doesNotMatch(rowOf(html, 'Late'), /Overdue/);
  assert.doesNotMatch(await get('/digest'), /Late/);
});

test('a task is edited in its row', async () => {
  const id = await addTask({ title: 'Draft', owner: 'Dana' });
  assert.match(await get(`/?edit=${id}`), new RegExp(`action="/tasks/${id}/edit"`));
  const saved = await post(`/tasks/${id}/edit`, { title: 'Final', owner: 'Omar', priority: '5', due: '2999-02-01' });
  assert.strictEqual(saved.status, 303);
  assert.match(rowOf(await get(), 'Final'), /Omar[\s\S]*Urgent[\s\S]*2999-02-01/);
});

test('a rejected edit explains why, keeps the typed values and changes nothing', async () => {
  const id = await addTask({ title: 'Stable' });
  const response = await post(`/tasks/${id}/edit`, { title: ' ', owner: 'Typed owner', priority: '3', due: '' });
  const html = await response.text();
  assert.strictEqual(response.status, 400);
  assert.match(html, /A task needs a title/);
  assert.match(html, /value="Typed owner"/);
  assert.ok(rowOf(await get(), 'Stable'));
  assert.doesNotMatch(await get(), /Typed owner/);
});

test('a deleted task offers an undo that brings it back', async () => {
  const id = await addTask({ title: 'Oops', owner: 'Lee', due: '2999-03-01' });
  const before = rowOf(await get(), 'Oops');
  const { headers } = await post(`/tasks/${id}/delete?owner=Lee`);
  const after = await get(headers.get('location'));
  assert.ok(!rowOf(after, 'Oops'));
  assert.match(after, new RegExp(`action="/tasks/${id}/restore\\?owner=Lee"`));
  const undone = await post(`/tasks/${id}/restore?owner=Lee`);
  assert.strictEqual(undone.headers.get('location'), '/?owner=Lee');
  assert.strictEqual(rowOf(await get(), 'Oops'), before);
});

test('search and owner filter work together and survive an action', async () => {
  const html = await get('/?q=RE&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain'));
  assert.ok(!rowOf(html, 'Reply to the supplier'));
  assert.ok(!rowOf(html, 'Update the price list'));
  const id = idOf(html, 'Renew the domain');
  assert.strictEqual((await post(`/tasks/${id}/toggle?q=RE&owner=Dana`)).headers.get('location'), '/?q=RE&owner=Dana');
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});

test('a new task that the filter would hide clears the filter', async () => {
  const hidden = await post('/tasks?owner=Dana', { title: 'For Omar', owner: 'Omar' });
  assert.strictEqual(hidden.headers.get('location'), '/');
  const shown = await post('/tasks?owner=Dana', { title: 'For Dana', owner: 'Dana' });
  assert.strictEqual(shown.headers.get('location'), '/?owner=Dana');
});

test('typed text is escaped', async () => {
  const html = await get(`/?q=${encodeURIComponent('"><script>x</script>')}`);
  assert.doesNotMatch(html, /<script>x/);
});

test('actions on a missing task return 404', async () => {
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/999/${action}`, { title: 'x' })).status, 404);
  }
});

const getAs = (cookie, path = '/') => fetch(base + path, { headers: { cookie } });
const before = (html, first, second) => html.indexOf(`>${first}</span>`) < html.indexOf(`>${second}</span>`);

test('the chosen sort is remembered, also with a filter', async () => {
  await addTask({ title: 'Sort Zed', owner: 'Zed', priority: '5' });
  await addTask({ title: 'Sort Abe', owner: 'Abe', priority: '1' });
  assert.ok(before(await get(), 'Sort Zed', 'Sort Abe'));
  const chosen = await fetch(`${base}/?sort=owner`);
  assert.ok(before(await chosen.text(), 'Sort Abe', 'Sort Zed'));
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  for (const path of ['/', '/?q=sort']) {
    const html = await (await getAs(cookie, path)).text();
    assert.ok(before(html, 'Sort Abe', 'Sort Zed'));
    assert.match(html, /<option value="owner" selected>/);
  }
});

test('an unknown sort falls back to priority and is not remembered', async () => {
  const response = await fetch(`${base}/?sort=toString`);
  assert.strictEqual(response.headers.get('set-cookie'), null);
  assert.match(await response.text(), /<option value="priority" selected>/);
  assert.match(await (await getAs('sort=constructor')).text(), /<option value="priority" selected>/);
});

const ownerRows = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)<\/td>/g)]
  .map(([, owner, ...counts]) => [owner, ...counts.map(Number)]);

test('the owner summary follows the search and owner filter', async () => {
  const late = await addTask({ title: 'Count late', owner: 'Una', due: '2000-01-01' });
  await addTask({ title: 'Count plain', owner: 'Una' });
  await addTask({ title: 'Count other', owner: 'Vic' });
  await addTask({ title: 'Count nobody' });
  assert.deepStrictEqual(ownerRows(await get('/?q=count')), [['Una', 2, 0, 1], ['Vic', 1, 0, 0], ['No owner', 1, 0, 0]]);
  assert.deepStrictEqual(ownerRows(await get('/?owner=Una')), [['Una', 2, 0, 1]]);
  assert.deepStrictEqual(ownerRows(await get('/?q=late&owner=Una')), [['Una', 1, 0, 1]]);
  await post(`/tasks/${late}/toggle`);
  assert.deepStrictEqual(ownerRows(await get('/?owner=Una')), [['Una', 1, 1, 0]]);
  assert.doesNotMatch(await get('/?q=nothing-like-this'), /<table/);
});
