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
