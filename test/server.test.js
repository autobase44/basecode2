const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

const picked = (html) => /aria-current="true">([^<]+)</.exec(html)[1];
const titles = (html) => [...html.matchAll(/class="title">([^<]+)</g)].map((match) => match[1]);

test('the picked order is remembered on the next visits', async (t) => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const load = async (cookie = '') => (await fetch(url, { headers: { cookie } })).text();

  assert.strictEqual(picked(await load()), 'Priority');

  const choice = await fetch(`${url}?sort=due`, { redirect: 'manual' });
  assert.strictEqual(choice.status, 303);
  assert.match(choice.headers.get('set-cookie'), /Max-Age=\d+/);
  const html = await load(choice.headers.get('set-cookie').split(';')[0]);
  assert.strictEqual(picked(html), 'Due date');
  assert.deepStrictEqual(titles(html).slice(0, 2), ['Update the price list', 'Renew the domain']);

  assert.strictEqual(picked(await load('sort=nonsense')), 'Priority');
  const unknown = await fetch(`${url}?sort=nonsense`, { redirect: 'manual' });
  assert.strictEqual(unknown.status, 200);
  assert.strictEqual(unknown.headers.get('set-cookie'), null);
});
