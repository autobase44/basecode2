const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const load = async (path, cookie = '') => {
  const res = await fetch(base + path, { headers: { cookie } });
  const html = await res.text();
  return {
    cookie: res.headers.get('set-cookie'),
    current: html.match(/aria-current="true">([^<]+)/)[1],
    titles: [...html.matchAll(/class="title">([^<]+)/g)].map((match) => match[1]),
  };
};

test('a chosen sort is remembered on the next load', async () => {
  const chosen = await load('/?sort=due');
  assert.strictEqual(chosen.current, 'Due date');
  assert.deepStrictEqual(chosen.titles, [
    'Reply to the supplier', 'Update the price list', 'Renew the domain', 'Plan the summer party', 'Order new chairs',
  ]);
  const reloaded = await load('/', `other=1; ${chosen.cookie.split(';')[0]}`);
  assert.strictEqual(reloaded.current, 'Due date');
  assert.deepStrictEqual(reloaded.titles, chosen.titles);
});

test('the list is sorted by priority without a valid choice', async () => {
  assert.strictEqual((await load('/')).current, 'Priority');
  assert.strictEqual((await load('/', 'sort=color')).current, 'Priority');
  const unknown = await load('/?sort=color', 'sort=owner');
  assert.strictEqual(unknown.current, 'Owner');
  assert.strictEqual(unknown.cookie, null);
});

test('a task added with a due date shows it', async () => {
  const res = await fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams({ title: 'File taxes', due: '2027-04-15' }) });
  assert.match(await res.text(), /datetime="2027-04-15">Due Apr 15, 2027</);
});
