const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');
const { renderPage } = require('../lib/page');
const { createStore, dayString } = require('../lib/tasks');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const item = (html, title) => html.split('<li ').find((part) => part.includes(`<span class="title">${title}</span>`));
const idOf = (html, title) => item(html, title).match(/id="task-(\d+)"/)[1];

test('the page shows the right count and it follows a toggle', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('a task goes through add, edit, delete and undo', async () => {
  await post('/tasks', { title: 'Late one', owner: 'Kim', priority: '1', due: dayString(-1) });
  let html = await get('/');
  const id = idOf(html, 'Late one');
  assert.match(item(html, 'Late one'), /class="overdue"[\s\S]*Overdue/);
  assert.match(await get('/digest'), /Overdue:[\s\S]*- Late one \(Kim\), due/);

  assert.match(await get(`/?edit=${id}`), /name="title" value="Late one"/);
  await post(`/tasks/${id}/edit`, { title: 'New name', owner: 'Lee', priority: '5', due: dayString(-1) });
  html = await get('/');
  assert.strictEqual(item(html, 'Late one'), undefined);
  assert.match(item(html, 'New name'), /Lee[\s\S]*Urgent/);

  const gone = await post(`/tasks/${id}/delete?q=new&owner=Lee`);
  assert.strictEqual(gone.headers.get('location'), `/?q=new&owner=Lee&deleted=${id}`);
  html = await get(gone.headers.get('location'));
  assert.strictEqual(item(html, 'New name'), undefined);
  assert.match(html, /Deleted "New name"[\s\S]*Undo/);

  const undone = await post(`/tasks/${id}/restore?q=new&owner=Lee`);
  assert.strictEqual(undone.headers.get('location'), '/?q=new&owner=Lee');
  assert.match(item(await get('/'), 'New name'), /Lee[\s\S]*Urgent/);
  await post(`/tasks/${id}/delete`);
});

test('input that is not valid is refused and changes nothing', async () => {
  const before = await get('/');
  assert.strictEqual((await post('/tasks', { title: ' ' })).status, 400);
  assert.strictEqual((await post('/tasks', { title: 'x', due: '2026-02-30' })).status, 400);
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/999/${action}`, { title: 'x' })).status, 404);
  }
  assert.strictEqual(await get('/'), before);
});

test('the page filters by search and owner together', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.ok(item(html, 'Reply to the supplier') && item(html, 'Plan the summer party'));
  assert.ok(!item(html, 'Renew the domain'));
  assert.match(html, /Showing 2 of 5/);
  assert.match(html, /action="\/tasks\/2\/toggle\?q=the&amp;owner=Omar"/);
  assert.match(await get('/?q=nothing'), /No tasks match/);
});

test('a done task past its date is not marked, and text is escaped', () => {
  const tasks = createStore([{ title: '<b>x</b>', owner: '"><i>', due: '2020-01-01', done: true }]).list();
  const html = renderPage(tasks, { q: '<b>', owner: '"><i>' });
  assert.match(html, /Due 1 Jan 2020/);
  assert.doesNotMatch(html, /class="badge"|class="overdue"/);
  assert.doesNotMatch(html, /<b>|<i>/);
});

test('the chosen sort order is remembered and works with the filter', async () => {
  const order = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);
  const visit = async (path, cookie = '') => {
    const res = await fetch(base + path, { headers: { cookie } });
    return { cookie: res.headers.get('set-cookie'), html: await res.text() };
  };
  const byDue = ['Update the price list', 'Reply to the supplier', 'Renew the domain', 'Plan the summer party', 'Order new chairs'];
  const chosen = await visit('/?sort=due');
  assert.deepStrictEqual(order(chosen.html), byDue);
  assert.match(chosen.cookie, /^sort=due;.*Max-Age=\d+/);

  const later = await visit('/', 'other=1; sort=due');
  assert.deepStrictEqual(order(later.html), byDue);
  assert.match(later.html, /value="due" selected/);
  assert.deepStrictEqual(order((await visit('/?owner=Dana&q=the', 'sort=due')).html), ['Update the price list', 'Renew the domain']);

  const byPriority = order((await visit('/')).html);
  assert.strictEqual(byPriority[0], 'Renew the domain');
  for (const bad of ['nope', 'constructor']) {
    const res = await visit(`/?sort=${bad}`, `sort=${bad}`);
    assert.strictEqual(res.cookie, null);
    assert.deepStrictEqual(order(res.html), byPriority);
    assert.deepStrictEqual(order((await visit(`/?sort=${bad}`, 'sort=due')).html), byDue);
  }
});

test('the owner summary is above the list and follows the search and owner filter', async () => {
  const rows = (html) => [...html.matchAll(/<th scope="row">([^<]*)<\/th>\s*<td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)].map((match) => match.slice(1).join(' '));
  const all = await get('/');
  assert.deepStrictEqual(rows(all), ['Dana 2 0 1', 'Lee 0 1 0', 'Omar 2 0 0']);
  assert.ok(all.indexOf('class="owners"') < all.indexOf('<ul>'));
  assert.deepStrictEqual(rows(await get('/?owner=Dana')), ['Dana 2 0 1']);
  assert.deepStrictEqual(rows(await get('/?q=the')), ['Dana 2 0 1', 'Omar 2 0 0']);
  assert.deepStrictEqual(rows(await get('/?q=domain&owner=Dana')), ['Dana 1 0 0']);
  assert.doesNotMatch(await get('/?q=nothing'), /<table/);
});

test('the owner summary escapes names and labels tasks without an owner', () => {
  const html = renderPage(createStore([{ title: 'a', owner: '<i>x' }, { title: 'b' }]).list());
  assert.match(html, /<th scope="row">&lt;i&gt;x<[\s\S]*<th scope="row">No owner</);
  assert.doesNotMatch(html, /<i>/);
});
