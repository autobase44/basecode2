const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let url;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { url = `http://127.0.0.1:${server.address().port}/`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const load = async (path = '', cookie = '') => {
  const res = await fetch(url + path, { headers: { cookie } });
  const html = await res.text();
  return {
    cookie: (res.headers.get('set-cookie') || '').split(';')[0],
    first: /class="title">([^<]*)/.exec(html)[1],
    current: /aria-current="true">([^<]*)/.exec(html)[1],
  };
};

test('the list starts sorted by priority', async () => {
  assert.deepStrictEqual(await load(), { cookie: '', first: 'Renew the domain', current: 'Priority' });
});

test('a picked sort is remembered on the next load', async () => {
  const picked = await load('?sort=due');
  assert.deepStrictEqual(picked, { cookie: 'sort=due', first: 'Reply to the supplier', current: 'Due date' });
  assert.deepStrictEqual(await load('', `other=1; ${picked.cookie}`), { cookie: '', first: 'Reply to the supplier', current: 'Due date' });
});

test('an unknown sort falls back to priority', async () => {
  assert.strictEqual((await load('?sort=toString')).current, 'Priority');
  assert.strictEqual((await load('', 'sort=nope')).current, 'Priority');
});
