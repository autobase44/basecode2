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
const rowOf = (html, title) => html.split('<li ').find((part) => part.includes(`>${title}</span>`));
const idOf = (html, title) => rowOf(html, title).match(/\/tasks\/(\d+)\/toggle/)[1];

async function addTask(form) {
  assert.strictEqual((await post('/tasks', form)).status, 303);
  return idOf(await get('/'), form.title);
}

test('the page shows the real done count', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('an overdue task is marked until it is done, and is in the digest', async () => {
  const id = await addTask({ title: 'Late one', priority: '1', due: '2020-01-02' });
  assert.match(rowOf(await get('/'), 'Late one'), /^class="overdue"[^]*Overdue: <time datetime="2020-01-02">/);
  assert.match(await get('/digest'), /- Late one, overdue since 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.match(rowOf(await get('/'), 'Late one'), /^class="done"[^]*Due <time/);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a task is edited in its row and keeps the filter', async () => {
  const id = await addTask({ title: 'Draft', owner: 'Kim' });
  assert.match(await get(`/?edit=${id}`), new RegExp(`action="/tasks/${id}/edit"[^]*value="Draft"[^]*value="Kim"`));
  const saved = await post(`/tasks/${id}/edit?q=fin&owner=Lu`, { title: 'Final', owner: 'Lu', priority: '4', due: '2999-01-01' });
  assert.strictEqual(saved.headers.get('location'), '/?q=fin&owner=Lu');
  assert.match(rowOf(await get('/'), 'Final'), />Lu<[^]*>High<[^]*Due <time datetime="2999-01-01">/);
});

test('a rejected edit shows why and keeps what was typed', async () => {
  const id = await addTask({ title: 'Keep me', owner: 'Kim' });
  const rejected = await post(`/tasks/${id}/edit`, { title: ' ', owner: 'Typed', priority: '3', due: '' });
  assert.strictEqual(rejected.status, 400);
  assert.match(await rejected.text(), /role="alert">A task needs a title[^]*value="Typed"/);
  assert.match(rowOf(await get('/'), 'Keep me'), />Kim</);
  assert.strictEqual((await post('/tasks/9999/edit', { title: 'x' })).status, 404);
});

test('a deleted task can be brought back with Undo', async () => {
  const id = await addTask({ title: 'Oops', owner: 'Kim' });
  const removed = (await post(`/tasks/${id}/delete?owner=Kim`)).headers.get('location');
  assert.strictEqual(removed, `/?owner=Kim&deleted=${id}`);
  const html = await get(removed);
  assert.strictEqual(rowOf(html, 'Oops'), undefined);
  assert.match(html, new RegExp(`action="/tasks/${id}/restore\\?owner=Kim"><button>Undo`));
  assert.strictEqual((await post(`/tasks/${id}/restore?owner=Kim`)).headers.get('location'), '/?owner=Kim');
  assert.match(rowOf(await get('/'), 'Oops'), />Kim</);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 404);
});

test('search and owner filter combine on the page', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.ok(rowOf(html, 'Renew the domain') && rowOf(html, 'Update the price list'));
  assert.strictEqual(rowOf(html, 'Reply to the supplier'), undefined);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(html, /Showing 2 of/);
});

test('a new task the filter would hide clears the filter', async () => {
  assert.strictEqual((await post('/tasks?owner=Dana', { title: 'Mine', owner: 'Dana' })).headers.get('location'), '/?owner=Dana');
  assert.strictEqual((await post('/tasks?owner=Dana', { title: 'Theirs', owner: 'Omar' })).headers.get('location'), '/');
});

test('typed text is escaped everywhere it is shown', async () => {
  const bad = '"><script>x</script>';
  const id = await addTask({ title: 'Safe', owner: bad });
  await post(`/tasks/${id}/edit`, { title: bad, owner: bad });
  const pages = [await get(`/?edit=${id}`), await get(`/?q=${encodeURIComponent(bad)}&owner=${encodeURIComponent(bad)}`)];
  const removed = await post(`/tasks/${id}/delete`);
  pages.push(await get(removed.headers.get('location')));
  pages.forEach((html) => assert.doesNotMatch(html, /<script>/));
});

test('the chosen order is remembered and keeps the filter and the undo notice', async () => {
  await addTask({ title: 'Sort zed', owner: 'Zed', priority: '5' });
  await addTask({ title: 'Sort amy', owner: 'Amy', priority: '1' });
  const order = async (cookie) => {
    const html = await (await fetch(`${base}/?q=sort`, { headers: { cookie } })).text();
    return [html.indexOf('>Sort amy<') < html.indexOf('>Sort zed<') ? 'amy first' : 'zed first', html.match(/aria-current="true">([^<]*)/)[1]];
  };
  const chosen = await fetch(`${base}/?q=sort&sort=owner&deleted=7`, { redirect: 'manual' });
  assert.strictEqual(chosen.headers.get('location'), '/?q=sort&deleted=7');
  const cookie = chosen.headers.get('set-cookie');
  assert.match(cookie, /Max-Age=31536000/);
  assert.deepStrictEqual(await order(`other=1; ${cookie.split(';')[0]}`), ['amy first', 'Owner']);
  assert.deepStrictEqual(await order(''), ['zed first', 'Priority']);
  assert.deepStrictEqual(await order('sort=constructor'), ['zed first', 'Priority']);
});

test('the owner summary follows the filters', async () => {
  const id = await addTask({ title: 'Count late', owner: 'Pia', due: '2020-01-02' });
  await addTask({ title: 'Count next', owner: 'Pia' });
  await addTask({ title: 'Count other', owner: 'Quin' });
  await addTask({ title: 'Count nobody' });
  const counts = async (query) => [...(await get(query)).matchAll(/<tr><th scope="row">(.*?)<\/tr>/g)]
    .map(([, line]) => line.replace(/<[^>]*>/g, ' ').trim().split(/\s{2,}/).join(' '));
  assert.deepStrictEqual(await counts('/?q=count'), ['Pia 2 0 1', 'Quin 1 0 0', 'No owner 1 0 0']);
  assert.deepStrictEqual(await counts('/?q=count&owner=Pia'), ['Pia 2 0 1']);
  assert.deepStrictEqual(await counts('/?q=next&owner=Pia'), ['Pia 1 0 0']);
  await post(`/tasks/${id}/toggle`);
  assert.deepStrictEqual(await counts('/?owner=Pia'), ['Pia 1 1 0']);
  assert.doesNotMatch(await get('/?q=matches-nothing'), /<table/);
});
