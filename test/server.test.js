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

const rows = async (path) => {
  const html = await (await fetch(url + path)).text();
  return {
    owners: [...html.matchAll(/<th scope="row">([^<]*)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)/g)].map((match) => match.slice(1).join(' ')),
    titles: [...html.matchAll(/class="title">([^<]*)/g)].map((match) => match[1]),
    html,
  };
};

test('the owner summary follows the filters', async () => {
  assert.deepStrictEqual((await rows('')).owners, ['Dana 2 0 0', 'Lee 0 1 0', 'Omar 2 0 0']);
  assert.deepStrictEqual((await rows('?status=done')).owners, ['Lee 0 1 0']);
  const dana = await rows('?owner=Dana&status=open');
  assert.deepStrictEqual(dana.owners, ['Dana 2 0 0']);
  assert.deepStrictEqual(dana.titles, ['Renew the domain', 'Update the price list']);
  assert.match(dana.html, /href="\/\?sort=due&amp;owner=Dana&amp;status=open"/);
  const none = await rows('?owner=Lee&status=open');
  assert.deepStrictEqual(none.owners, []);
  assert.match(none.html, /No tasks match/);
});

test('unknown filters are ignored', async () => {
  assert.strictEqual((await rows('?owner=Nobody&status=toString')).titles.length, 5);
});

test('ticking a task keeps the filters', async () => {
  const tick = () => fetch(`${url}tasks/1/toggle?owner=Dana&status=open`, { method: 'POST', redirect: 'manual' });
  assert.strictEqual((await tick()).headers.get('location'), '/?owner=Dana&status=open');
  assert.deepStrictEqual((await rows('?owner=Dana')).owners, ['Dana 1 1 0']);
  await tick();
});
