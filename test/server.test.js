const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.closeAllConnections(); server.close(); });

const post = (path, fields, headers = {}) => fetch(base + path, {
  method: 'POST', body: new URLSearchParams(fields), headers, redirect: 'manual',
});
const load = async (cookie) => {
  const html = await (await fetch(`${base}/`, { headers: cookie ? { cookie } : {} })).text();
  return {
    html,
    first: /class="title">([^<]*)</.exec(html)[1],
    chosen: /name="sort".*?value="(\w+)" selected/.exec(html)[1],
  };
};

test('the chosen sort is remembered on every later load, only for that browser', async () => {
  const res = await post('/sort', { sort: 'due' });
  assert.strictEqual(res.status, 303);
  assert.match(res.headers.get('set-cookie'), /Max-Age=31536000/);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  for (const page of [await load(cookie), await load(`other=1; ${cookie}`)]) {
    assert.strictEqual(page.chosen, 'due');
    assert.strictEqual(page.first, 'Reply to the supplier');
  }
  assert.strictEqual((await load()).chosen, 'priority');
});

test('an unknown sort is refused, and an unknown saved one falls back to priority', async () => {
  const res = await post('/sort', { sort: 'constructor' });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.headers.get('set-cookie'), null);
  assert.strictEqual((await load('sort=constructor')).chosen, 'priority');
});

test('a task added with a due date shows it, and a bad date is refused', async () => {
  assert.strictEqual((await post('/tasks', { title: 'File taxes', due: '2027-04-15' })).status, 303);
  assert.match((await load()).html, /File taxes[\s\S]*?Apr 15, 2027/);
  assert.strictEqual((await post('/tasks', { title: 'Bad', due: '2027-02-30' })).status, 400);
});
