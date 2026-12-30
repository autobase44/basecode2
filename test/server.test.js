const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

const BY_PRIORITY = ['Renew the domain', 'Reply to the supplier', 'Update the price list', 'Plan the summer party', 'Order new chairs'];
const BY_DUE = ['Reply to the supplier', 'Update the price list', 'Renew the domain', 'Plan the summer party', 'Order new chairs'];

const titles = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.close();
  server.closeAllConnections();
});

const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });

test('the page is sorted by priority when nothing valid was chosen', async () => {
  for (const [path, cookie] of [['/'], ['/?sort=nope'], ['/', 'sort=nope']]) {
    const res = await get(path, cookie);
    assert.strictEqual(res.headers.get('set-cookie'), null);
    assert.deepStrictEqual(titles(await res.text()), BY_PRIORITY);
  }
});

test('a chosen sort is remembered on the next visit', async () => {
  const chosen = await get('/?sort=due');
  assert.deepStrictEqual(titles(await chosen.text()), BY_DUE);
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  const html = await (await get('/', `other=1; ${cookie}`)).text();
  assert.deepStrictEqual(titles(html), BY_DUE);
  assert.match(html, /<a href="\/\?sort=due" aria-current="true">/);
});

test('the digest ignores the chosen sort', async () => {
  const text = await (await get('/digest', 'sort=due')).text();
  assert.strictEqual(text, 'Needs attention:\n- Renew the domain (Dana)\n- Reply to the supplier (Omar)');
});

test('the form saves a due date and refuses an invalid one', async () => {
  const post = (due) => fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams({ title: 'Dated', due }) });
  assert.match(await (await post('2027-03-05')).text(), /<time class="due" datetime="2027-03-05">Due Mar 5, 2027<\/time>/);
  assert.strictEqual((await post('2027-02-30')).status, 400);
});

test('the chosen sort holds after adding and toggling a task', async () => {
  const cookie = (await get('/?sort=due')).headers.get('set-cookie').split(';')[0];
  // Follows the redirect by hand, as a browser sends its cookie along.
  const post = async (path, form) => {
    const res = await fetch(base + path, { method: 'POST', body: new URLSearchParams(form), headers: { cookie }, redirect: 'manual' });
    return (await get(res.headers.get('location'), cookie)).text();
  };
  const added = await post('/tasks', { title: 'Overdue', due: '2020-01-01' });
  assert.match(added, /sort=due" aria-current="true"/);
  assert.deepStrictEqual(titles(added).slice(0, 2), ['Overdue', 'Reply to the supplier']);

  const toggled = await post('/tasks/2/toggle', {});
  assert.match(toggled, /sort=due" aria-current="true"/);
  assert.deepStrictEqual(titles(toggled).slice(0, 2), ['Overdue', 'Update the price list']);
});

// The tests below run after the ones above added "Dated" and "Overdue" (no owner) and finished "Reply to the supplier" (Omar).
const owners = (html) => [...html.matchAll(/<tr><th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)<\/td>/g)]
  .map(([, owner, ...counts]) => [owner, ...counts.map(Number)]);

test('the owner summary counts only the tasks the filters show', async () => {
  const page = async (path) => (await get(path)).text();
  assert.deepStrictEqual(owners(await page('/')), [['Dana', 2, 0, 0], ['Lee', 0, 1, 0], ['Omar', 1, 1, 0], ['No owner', 2, 0, 1]]);
  assert.deepStrictEqual(owners(await page('/?status=done')), [['Lee', 0, 1, 0], ['Omar', 0, 1, 0]]);

  const omar = await page('/?status=open&owner=omar');
  assert.deepStrictEqual(owners(omar), [['Omar', 1, 0, 0]]);
  assert.deepStrictEqual(titles(omar), ['Plan the summer party']);
  assert.deepStrictEqual(titles(await page('/?status=overdue&owner=')), ['Overdue']);
  assert.match(await page('/?status=overdue&owner=Dana'), /No tasks match these filters/);
  assert.strictEqual(titles(await page('/?status=nope&owner=Nobody')).length, 7);
});

test('filters and the remembered sort work together', async () => {
  const html = await (await get('/?status=open&owner=Dana', 'sort=due')).text();
  assert.deepStrictEqual(titles(html), ['Update the price list', 'Renew the domain']);
  assert.match(html, /href="\/\?status=open&amp;owner=Dana&amp;sort=owner"/);
  assert.match(html, /href="\/\?status=done&amp;owner=Dana"/);
});

test('toggling keeps the filters, and adding drops them only when they would hide the new task', async () => {
  const location = async (path, form = {}) => (await fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' })).headers.get('location');
  assert.strictEqual(await location('/tasks/1/toggle?status=open&owner=Dana'), '/?status=open&owner=Dana');
  assert.strictEqual(await location('/tasks?owner=Dana', { title: 'Hers', owner: 'Dana' }), '/?owner=Dana');
  assert.strictEqual(await location('/tasks?owner=Dana', { title: 'His', owner: 'Omar' }), '/');
});

test('owner names are escaped in the filters and the summary', async () => {
  const owner = '<b>"R&D"';
  const html = await (await fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams({ title: 'x', owner }) })).text();
  assert.ok(!html.includes('<b>'));
  const href = html.match(/href="([^"]*)">&lt;b&gt;&quot;R&amp;D&quot;<\/a>/)[1].replaceAll('&amp;', '&');
  assert.deepStrictEqual(titles(await (await get(href)).text()), ['x']);
});
