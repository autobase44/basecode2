const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const post = (path, form = {}, cookie = '') => fetch(base + path, {
  method: 'POST', body: new URLSearchParams(form), headers: { cookie }, redirect: 'manual',
});
const page = async (cookie = '') => (await fetch(base, { headers: { cookie } })).text();
const titles = (html) => [...html.matchAll(/class="title">([^<]*)/g)].map((match) => match[1]);
const selected = (html) => [...html.matchAll(/value="(\w+)" aria-pressed="true"/g)].map((match) => match[1]);

const BY_PRIORITY = ['Renew the domain', 'Reply to the supplier', 'Update the price list', 'Plan the summer party', 'Order new chairs'];
const BY_DUE = ['Reply to the supplier', 'Renew the domain', 'Plan the summer party', 'Update the price list', 'Order new chairs'];

test('the page sorts by priority without a valid saved choice', async () => {
  for (const cookie of ['', 'sort=nope', 'sort=constructor']) {
    const html = await page(cookie);
    assert.deepStrictEqual(selected(html), ['priority']);
    assert.deepStrictEqual(titles(html), BY_PRIORITY);
  }
});

test('a chosen sort is saved and used on later visits', async () => {
  const response = await post('/sort', { by: 'due' });
  assert.strictEqual(response.status, 303);
  const saved = response.headers.get('set-cookie');
  assert.match(saved, /Max-Age=31536000/);
  const html = await page(`other=1; ${saved.split(';')[0]}`);
  assert.deepStrictEqual(selected(html), ['due']);
  assert.deepStrictEqual(titles(html), BY_DUE);
});

test('an unknown sort is refused and not saved', async () => {
  const response = await post('/sort', { by: 'nope' });
  assert.strictEqual(response.status, 400);
  assert.strictEqual(response.headers.get('set-cookie'), null);
});

test('the add form takes an optional due date', async () => {
  assert.strictEqual((await post('/tasks', { title: 'bad date', due: '2027-02-30' })).status, 400);
  assert.strictEqual((await post('/tasks', { title: 'no date', due: '' })).status, 303);
  assert.strictEqual((await post('/tasks', { title: 'dated', due: '2027-03-04' })).status, 303);
  const html = await page();
  assert.match(html, /<time class="due" datetime="2027-03-04">Due Mar 4, 2027<\/time>/);
  assert.ok(titles(html).includes('no date'));
  assert.ok(!titles(html).includes('bad date'));
});
