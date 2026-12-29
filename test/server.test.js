const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');
const { renderPage } = require('../lib/page');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const idOf = (html, title) => html.match(new RegExp(`/tasks/(\\d+)/toggle[^>]*><button[^>]* aria-label="Toggle ${title}"`))[1];
const rowOf = (html, title) => html.split('<li ').find((part) => part.includes(`<span class="title">${title}</span>`));

test('the page counts the done tasks and follows a toggle', async () => {
  const html = await get('/');
  assert.match(html, /1 of 5 done, 4 open/);
  const id = idOf(html, 'Renew the domain');
  await post(`/tasks/${id}/toggle`);
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post(`/tasks/${id}/toggle`);
});

test('a task goes through add, overdue, digest, edit, delete and undo', async () => {
  await post('/tasks', { title: 'Late thing', owner: 'Lee', priority: '1', due: '2020-01-02' });
  let html = await get('/');
  const id = idOf(html, 'Late thing');
  assert.match(rowOf(html, 'Late thing'), /class="overdue"[\s\S]*Overdue[\s\S]*2020-01-02/);
  assert.match(await get('/digest'), /Overdue:\n- Late thing \(Lee\), due 2020-01-02/);

  assert.match(await get(`/?edit=${id}`), /value="Late thing"[\s\S]*value="Lee"[\s\S]*value="2020-01-02"/);
  const rejected = await post(`/tasks/${id}/edit`, { title: ' ', owner: 'Typed', priority: '2' });
  assert.strictEqual(rejected.status, 400);
  assert.match(await rejected.text(), /needs a title[\s\S]*value="Typed"/);
  await post(`/tasks/${id}/edit`, { title: 'New name', owner: 'Omar', priority: '5', due: '2999-01-02' });
  html = await get('/');
  assert.doesNotMatch(html, /Late thing/);
  assert.match(rowOf(html, 'New name'), /class=""[\s\S]*Omar[\s\S]*Urgent[\s\S]*2999-01-02/);

  const removed = await post(`/tasks/${id}/delete?q=new&owner=Omar`);
  assert.strictEqual(removed.headers.get('location'), `/?q=new&owner=Omar&deleted=${id}`);
  html = await get(removed.headers.get('location'));
  assert.strictEqual(rowOf(html, 'New name'), undefined);
  assert.match(html, new RegExp(`action="/tasks/${id}/restore\\?q=new&amp;owner=Omar"`));
  const restored = await post(`/tasks/${id}/restore?q=new&owner=Omar`);
  assert.match(rowOf(await get(restored.headers.get('location')), 'New name'), /Omar[\s\S]*Urgent[\s\S]*2999-01-02/);
  await post(`/tasks/${id}/delete`);
});

test('the page filters by search and owner together and keeps both filled in', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain') && rowOf(html, 'Update the price list'));
  assert.strictEqual(rowOf(html, 'Reply to the supplier'), undefined);
  assert.match(html, /name="q"[^>]*value="the"/);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(await get('/?q=chairs&owner=Dana'), /No tasks match this search/);
});

test('a rejected new task keeps what was typed', async () => {
  const response = await post('/tasks', { title: 'Party', owner: 'Lee', due: '2025-02-30' });
  assert.strictEqual(response.status, 400);
  assert.match(await response.text(), /real date[\s\S]*value="Party"[\s\S]*value="Lee"/);
});

test('unknown tasks give a 404', async () => {
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/999/${action}`, { title: 'x' })).status, 404);
  }
});

test('text from people is escaped everywhere it is shown', () => {
  const nasty = '"><script>x</script>';
  const task = { id: 1, title: nasty, owner: nasty, priority: 3, due: '', done: false };
  for (const view of [{}, { editId: 1 }, { q: nasty, owner: nasty }, { deleted: task }, { error: nasty, draft: task }]) {
    assert.doesNotMatch(renderPage([task], view), /<script>/);
  }
});

test('the chosen sort is remembered for the browser, and works with the filter', async () => {
  const order = (html) => [...html.matchAll(/<span class="title">([^<]*)</g)].map((match) => match[1]);
  const byOwner = ['Renew the domain', 'Update the price list', 'Reply to the supplier', 'Plan the summer party', 'Order new chairs'];
  const chosen = await fetch(`${base}/?sort=owner`);
  assert.deepStrictEqual(order(await chosen.text()), byOwner);
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  const later = async (path, value = cookie) => (await fetch(base + path, { headers: { cookie: value } })).text();

  const html = await later('/', `other=1; ${cookie}`);
  assert.deepStrictEqual(order(html), byOwner);
  assert.match(html, /<option value="owner" selected>/);
  assert.deepStrictEqual(order(await later('/?q=the&owner=Omar')), ['Reply to the supplier', 'Plan the summer party']);
  assert.match(await later('/?sort=priority'), /<option value="priority" selected>/);
  for (const bad of ['sort=nonsense', 'sort=constructor']) assert.match(await later('/', bad), /<option value="priority" selected>/);
});

test('the owner summary follows the search and the owner filter', () => {
  const task = { priority: 3, due: '', done: false };
  const tasks = [
    { ...task, id: 1, title: 'Pay rent', owner: 'Dana', due: '2025-06-01' }, { ...task, id: 2, title: 'Call', owner: 'Dana', done: true },
    { ...task, id: 3, title: 'Pay tax', owner: 'Omar' }, { ...task, id: 4, title: 'Tidy up', owner: '' },
  ];
  const counts = (view) => [...renderPage(tasks, { day: '2025-06-10', ...view }).matchAll(/<th scope="row">(.*?)<\/tr>/g)]
    .map((match) => match[1].replace(/<[^>]*>/g, ' ').split(/ +/).join(' ').trim());
  assert.deepStrictEqual(counts({}), ['Dana 1 1 1', 'Omar 1 0 0', 'No owner 1 0 0']);
  assert.deepStrictEqual(counts({ q: 'pay' }), ['Dana 1 0 1', 'Omar 1 0 0']);
  assert.deepStrictEqual(counts({ owner: 'Dana' }), ['Dana 1 1 1']);
  assert.deepStrictEqual(counts({ q: 'pay', owner: 'Omar' }), ['Omar 1 0 0']);
  assert.doesNotMatch(renderPage(tasks, { q: 'nothing' }), /<table/);
});
