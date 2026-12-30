const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = (path, cookie = '') => fetch(base + path, { headers: { cookie }, redirect: 'manual' });
const titles = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);
const current = (html) => html.match(/aria-current="true">([^<]*)</)[1];

const ORDERS = {
  priority: ['Priority', ['Renew the domain', 'Reply to the supplier', 'Update the price list', 'Plan the summer party', 'Order new chairs']],
  due: ['Due date', ['Update the price list', 'Reply to the supplier', 'Renew the domain', 'Plan the summer party', 'Order new chairs']],
  owner: ['Owner', ['Renew the domain', 'Update the price list', 'Reply to the supplier', 'Plan the summer party', 'Order new chairs']],
};

for (const [sort, [label, expected]] of Object.entries(ORDERS)) {
  test(`choosing ${sort} is remembered on the next load`, async () => {
    const chosen = await get(`/?sort=${sort}`);
    assert.strictEqual(chosen.status, 303);
    assert.strictEqual(chosen.headers.get('location'), '/');
    const cookie = chosen.headers.get('set-cookie');
    assert.match(cookie, /Max-Age=31536000/);
    const html = await (await get('/', `other=1; ${cookie.split(';')[0]}`)).text();
    assert.strictEqual(current(html), label);
    assert.deepStrictEqual(titles(html), expected);
  });
}

test('an unknown order falls back to priority and is not saved', async () => {
  for (const [path, cookie] of [['/?sort=constructor', ''], ['/', 'sort=constructor'], ['/', '']]) {
    const response = await get(path, cookie);
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.headers.get('set-cookie'), null);
    assert.strictEqual(current(await response.text()), 'Priority');
  }
});

test('a new task keeps its due date, and a bad date is refused', async () => {
  const post = (due) => fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams({ title: 'Call the bank', due }), redirect: 'manual' });
  assert.strictEqual((await post('2027-02-30')).status, 400);
  assert.strictEqual((await post('')).status, 303);
  assert.strictEqual((await post('2027-03-04')).status, 303);
  assert.match(await (await get('/')).text(), /datetime="2027-03-04">Due Mar 4, 2027</);
});
