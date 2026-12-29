const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
/** Adds a task and returns its id, read from its edit link. */
async function add(form) {
  await post('/tasks', form);
  const html = await get(`/?${new URLSearchParams({ q: form.title })}`);
  return html.match(/edit=(\d+)/)[1];
}

test('the page counts the done sample task', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('the page marks an overdue task and shows its date, until it is done', async () => {
  const id = await add({ title: 'Late one', due: '2020-01-02' });
  assert.match(await get('/?q=Late'), /class="overdue"[\s\S]*Overdue: <time datetime="2020-01-02">/);
  assert.match(await get('/digest'), /Overdue:\n- Late one, due 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.doesNotMatch(await get('/?q=Late'), /class="[^"]*overdue/);
});

test('a task is edited in place and an empty title is refused', async () => {
  const id = await add({ title: 'Before', due: '2099-01-01' });
  assert.match(await get(`/?q=Before&edit=${id}`), /value="Before"/);
  assert.strictEqual((await post(`/tasks/${id}/edit`, { title: 'After <b>', owner: 'Kim', priority: '4', due: '' })).status, 303);
  const html = await get('/?q=After');
  assert.match(html, /After &lt;b&gt;<\/span>\s*<span class="owner">Kim<\/span>\s*<span class="priority p4">/);
  assert.doesNotMatch(html, /2099-01-01/);
  const refused = await post(`/tasks/${id}/edit`, { title: ' ' });
  assert.strictEqual(refused.status, 400);
  assert.match(await refused.text(), /role="alert">A task needs a title/);
});

test('delete offers an undo that brings the task back, and keeps the filter', async () => {
  const id = await add({ title: 'Remove me', owner: 'A & B' });
  const filter = 'q=Remove&owner=A+%26+B';
  const gone = await post(`/tasks/${id}/delete?${filter}`);
  assert.strictEqual(gone.headers.get('location'), `/?${filter}&deleted=${id}`);
  const html = await get(gone.headers.get('location'));
  assert.match(html, /No tasks match/);
  assert.match(html, new RegExp(`/tasks/${id}/restore`));
  assert.strictEqual((await post(`/tasks/${id}/restore?${filter}`)).headers.get('location'), `/?${filter}`);
  assert.match(await get(`/?${filter}`), /Showing 1 of/);
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 404);
});

test('the page combines search and owner', async () => {
  const html = await get('/?q=the&owner=Omar');
  assert.match(html, /Reply to the supplier/);
  assert.match(html, /Plan the summer party/);
  assert.doesNotMatch(html, /Renew the domain|Update the price list/);
});

test('the chosen sort is remembered on the next visit, and an unknown one is ignored', async () => {
  const chosen = await fetch(`${base}/?sort=owner`);
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  const visit = async (path, headers) => (await fetch(base + path, { headers })).text();
  const html = await visit('/', { cookie: `other=1; ${cookie}` });
  assert.match(html, /<option value="owner" selected>/);
  assert.ok(html.indexOf('Update the price list') < html.indexOf('Reply to the supplier'));
  assert.match(await visit('/', {}), /<option value="priority" selected>/);
  const unknown = await fetch(`${base}/?sort=constructor`, { headers: { cookie: 'sort=toString' } });
  assert.strictEqual(unknown.headers.get('set-cookie'), null);
  assert.match(await unknown.text(), /<option value="priority" selected>/);
});

test('the owner summary follows the search and owner filter', async () => {
  await add({ title: 'Tally one', owner: 'Pat <i>', due: '2020-01-02' });
  await add({ title: 'Tally two', owner: 'Pat <i>' });
  await add({ title: 'Tally three' });
  const rows = async (query) => [...(await get(`/?${query}`)).matchAll(/<tr><th scope="row">.*?<\/tr>/g)]
    .map(([row]) => row.replace(/<[^>]+>/g, ' ').trim().split(/\s{2,}/).join(' | '));
  assert.deepStrictEqual(await rows('q=tally'), ['Pat &lt;i&gt; | 2 | 0 | 1', 'No owner | 1 | 0 | 0']);
  assert.deepStrictEqual(await rows('q=two&owner=Pat+%3Ci%3E'), ['Pat &lt;i&gt; | 1 | 0 | 0']);
  assert.doesNotMatch(await get('/?q=nothing-like-this'), /data-testid="owners"/);
});
