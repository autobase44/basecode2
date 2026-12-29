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
const page = async (cookie = '') => {
  const html = await (await fetch(base, { headers: { cookie } })).text();
  return {
    html,
    titles: [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]),
    sort: html.match(/value="(\w+)" aria-pressed="true"/)[1],
  };
};

const BY_PRIORITY = ['Renew the domain', 'Reply to the supplier', 'Update the price list', 'Plan the summer party', 'Order new chairs'];
const BY_DUE = ['Reply to the supplier', 'Update the price list', 'Renew the domain', 'Plan the summer party', 'Order new chairs'];

test('the list starts by priority, also with an unknown saved sort', async () => {
  for (const cookie of ['', 'sort=nope', 'sort=constructor']) {
    const { titles, sort } = await page(cookie);
    assert.deepStrictEqual(titles, BY_PRIORITY);
    assert.strictEqual(sort, 'priority');
  }
});

test('an unknown sort is refused and not saved', async () => {
  const res = await post('/sort', { sort: 'nope' });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.headers.get('set-cookie'), null);
});

test('the chosen sort is saved and survives reloads, adding and toggling', async () => {
  const res = await post('/sort', { sort: 'due' });
  assert.strictEqual(res.status, 303);
  assert.match(res.headers.get('set-cookie'), /Max-Age=31536000/);
  const cookie = `theme=dark; ${res.headers.get('set-cookie').split(';')[0]}`;
  assert.deepStrictEqual((await page(cookie)).titles, BY_DUE);

  const digestBefore = await (await fetch(`${base}/digest`, { headers: { cookie } })).text();
  assert.strictEqual(digestBefore, 'Needs attention:\n- Renew the domain (Dana)\n- Reply to the supplier (Omar)');

  assert.strictEqual((await post('/tasks', { title: 'New one', due: '2027-01-01' }, cookie)).status, 303);
  const added = await page(cookie);
  assert.deepStrictEqual(added.titles, ['New one', ...BY_DUE]);
  assert.match(added.html, /datetime="2027-01-01">Due 1 Jan 2027</);

  await post('/tasks/6/toggle', {}, cookie);
  const toggled = await page(cookie);
  assert.strictEqual(toggled.sort, 'due');
  assert.deepStrictEqual(toggled.titles, [...BY_DUE, 'New one']);
});

test('an invalid due date is refused', async () => {
  const res = await post('/tasks', { title: 'Bad date', due: '2027-02-30' });
  assert.strictEqual(res.status, 400);
  assert.match(await res.text(), /real date/);
  assert.ok(!(await page()).titles.includes('Bad date'));
});
