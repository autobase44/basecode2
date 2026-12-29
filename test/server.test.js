const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');
const { renderPage } = require('../lib/page');
const { createStore } = require('../lib/tasks');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, fields = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const idOf = (html, title) => html.match(new RegExp(`data-id="(\\d+)">(?:(?!</li>)[\\s\\S])*?>${title}<`))[1];

test('the page counts the done tasks and follows a toggle', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
  await post('/tasks/1/toggle');
  assert.match(await get('/'), /2 of 5 done, 3 open/);
  await post('/tasks/1/toggle');
});

test('the page marks only open tasks past their due date as overdue', () => {
  const page = (task) => renderPage(createStore([{ title: 'x', ...task }]).list(), { day: '2026-03-10' });
  assert.match(page({ due: '2026-03-09' }), /<time>2026-03-09<\/time>.*>Overdue<\/strong>/);
  assert.doesNotMatch(page({ due: '2026-03-10' }), />Overdue<\/strong>/);
  assert.doesNotMatch(page({ due: '2026-03-09', done: true }), />Overdue<\/strong>/);
});

test('a task can be added with a due date, edited, deleted and restored', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Late thing', owner: 'Ana', priority: '2', due: '2020-01-02' })).status, 303);
  const id = idOf(await get('/'), 'Late thing');
  assert.match(await get('/digest'), /Overdue:\n- Late thing \(Ana\), due 2020-01-02/);

  assert.match(await get(`/?edit=${id}`), /name="title"[^>]*value="Late thing"/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: ' ', owner: 'Ana', priority: '2', due: '' })).status, 400);
  await post(`/tasks/${id}/edit`, { title: 'New name', owner: 'Bo', priority: '4', due: '' });
  const edited = await get('/?owner=Bo');
  assert.match(edited, /New name/);
  assert.match(edited, /class="priority p4"/);
  assert.doesNotMatch(edited, /class="due"/);

  const removed = await post(`/tasks/${id}/delete`);
  assert.strictEqual(removed.headers.get('location'), `/?deleted=${id}`);
  const gone = await get(`/?deleted=${id}`);
  assert.doesNotMatch(gone, new RegExp(`data-id="${id}"`));
  assert.match(gone, /Deleted “New name”[\s\S]*Undo/);
  await post(`/tasks/${id}/restore`);
  assert.match(await get('/'), new RegExp(`data-id="${id}"`));
  await post(`/tasks/${id}/delete`);
});

test('search and owner work together and stay on after an action', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.match(html, /Showing 2 of 5/);
  assert.match(html, /Reply to the supplier/);
  assert.doesNotMatch(html, /Renew the domain/);
  assert.match(html, /action="\/tasks\/2\/toggle\?q=the&amp;owner=Omar"/);
  const done = await post('/tasks/2/toggle?q=the&owner=Omar');
  assert.strictEqual(done.headers.get('location'), '/?q=the&owner=Omar');
  await post('/tasks/2/toggle');
  assert.match(await get('/?q=nothing-like-this'), /No tasks match/);
});

test('typed text is escaped and unknown tasks are a 404', async () => {
  assert.match(await get('/?q=%22%3E%3Cscript%3E'), /value="&quot;&gt;&lt;script&gt;"/);
  const statuses = await Promise.all(['toggle', 'edit', 'delete', 'restore'].map(async (name) => (await post(`/tasks/999/${name}`, { title: 'x' })).status));
  assert.deepStrictEqual(statuses, [404, 404, 404, 404]);
});

test('the chosen sort is remembered, works with the filters, and ignores unknown values', async () => {
  const load = async (path, cookie = '') => {
    const res = await fetch(base + path, { headers: { cookie } });
    const html = await res.text();
    return { cookie: res.headers.get('set-cookie'), owners: [...html.matchAll(/class="owner">([^<]*)</g)].map((match) => match[1]), html };
  };
  const chosen = await load('/?sort=owner');
  assert.deepStrictEqual(chosen.owners, ['Dana', 'Dana', 'Omar', 'Omar', 'Lee']);
  assert.match(chosen.cookie, /^sort=owner; .*Max-Age=\d+/);

  const later = await load('/', 'other=1; sort=owner');
  assert.deepStrictEqual(later.owners, chosen.owners);
  assert.match(later.html, /<option value="owner" selected>Owner</);
  assert.deepStrictEqual((await load('/?q=the', 'sort=owner')).owners, ['Dana', 'Dana', 'Omar', 'Omar']);

  const unknown = await load('/?sort=constructor', 'sort=nope');
  assert.strictEqual(unknown.cookie, null);
  assert.match(unknown.html, /<option value="priority" selected>/);
});

test('the owner summary follows the search and owner filter', () => {
  const tasks = createStore([
    { title: 'pay rent', owner: 'Dana', due: '2026-03-01' }, { title: 'pay tax', owner: 'Dana', done: true },
    { title: 'pay bill', owner: '<Omar>' }, { title: 'call', owner: 'Dana' }, { title: 'sweep' },
  ]).list();
  const owners = (view) => [...renderPage(tasks, { day: '2026-03-10', ...view })
    .matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)].map((match) => match.slice(1).join(' '));
  assert.deepStrictEqual(owners(), ['&lt;Omar&gt; 1 0 0', 'Dana 2 1 1', 'No owner 1 0 0']);
  assert.deepStrictEqual(owners({ q: 'pay' }), ['&lt;Omar&gt; 1 0 0', 'Dana 1 1 1']);
  assert.deepStrictEqual(owners({ owner: 'Dana' }), ['Dana 2 1 1']);
  assert.deepStrictEqual(owners({ q: 'call', owner: 'Dana' }), ['Dana 1 0 0']);
  assert.doesNotMatch(renderPage(tasks, { q: 'zzz' }), /data-testid="owners"/);
});
