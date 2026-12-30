const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

test('the chosen sort is remembered on the next page load', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://localhost:${server.address().port}`;
  const choose = (sort) => fetch(`${url}/sort`, { method: 'POST', body: new URLSearchParams({ sort }), redirect: 'manual' });
  const load = async (cookie) => {
    const html = await (await fetch(url, { headers: { cookie } })).text();
    return {
      titles: [...html.matchAll(/class="title">([^<]*)/g)].map((match) => match[1]),
      selected: html.match(/name="sort".*?value="(\w+)" selected/)[1],
    };
  };

  const expected = {
    due: ['Reply to the supplier', 'Update the price list', 'Renew the domain', 'Plan the summer party', 'Order new chairs'],
    owner: ['Renew the domain', 'Update the price list', 'Reply to the supplier', 'Plan the summer party', 'Order new chairs'],
    priority: ['Renew the domain', 'Reply to the supplier', 'Update the price list', 'Plan the summer party', 'Order new chairs'],
  };
  for (const [sort, titles] of Object.entries(expected)) {
    const response = await choose(sort);
    assert.strictEqual(response.status, 303);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    assert.deepStrictEqual(await load(`other=1; ${cookie}`), { titles, selected: sort });
  }

  assert.strictEqual((await choose('constructor')).status, 400);
  assert.deepStrictEqual(await load('sort=constructor'), { titles: expected.priority, selected: 'priority' });
});

test('the chosen filters apply to the list and the owner summary on the next page load', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://localhost:${server.address().port}`;
  const choose = (filters) => fetch(`${url}/filter`, { method: 'POST', body: new URLSearchParams(filters), redirect: 'manual' });
  const load = async (cookie) => {
    const html = await (await fetch(url, { headers: { cookie } })).text();
    return {
      titles: [...html.matchAll(/class="title">([^<]*)/g)].map((match) => match[1]),
      owners: [...html.matchAll(/<th scope="row">([^<]*)/g)].map((match) => match[1]),
    };
  };

  const response = await choose({ owner: 'Omar', status: 'open' });
  assert.strictEqual(response.status, 303);
  const cookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.deepStrictEqual(await load(cookie), { titles: ['Reply to the supplier', 'Plan the summer party'], owners: ['Omar'] });

  assert.strictEqual((await choose({ status: 'constructor' })).status, 400);
  const everything = await load('owner=%; status=constructor');
  assert.strictEqual(everything.titles.length, 5);
  assert.deepStrictEqual(everything.owners, ['Dana', 'Lee', 'Omar']);
});
