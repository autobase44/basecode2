const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });
const post = (path, fields) => fetch(base + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields) });
const picked = (html) => /<a [^>]*aria-current="true">([^<]*)/.exec(html)[1];
const firstTitle = (html) => /<span class="title">([^<]*)/.exec(html)[1];

test('the chosen sort is remembered on the next visit', async () => {
  const chosen = await get('/?sort=due');
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  assert.strictEqual(cookie, 'sort=due');
  assert.strictEqual(picked(await chosen.text()), 'Due date');
  const html = await (await get('/', `other=1; ${cookie}`)).text();
  assert.strictEqual(picked(html), 'Due date');
  assert.strictEqual(firstTitle(html), 'Reply to the supplier');
});

test('an unknown sort falls back to priority and is not remembered', async () => {
  for (const [path, cookie] of [['/'], ['/?sort=constructor'], ['/', 'sort=nope']]) {
    const res = await get(path, cookie);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('set-cookie'), null);
    assert.strictEqual(picked(await res.text()), 'Priority');
  }
});

test('a task can be added with a due date, and a bad date is refused', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Dated', due: '2027-03-04' })).status, 303);
  assert.strictEqual((await post('/tasks', { title: 'Undated', due: '' })).status, 303);
  const bad = await post('/tasks', { title: 'Broken', due: '2027-02-30' });
  assert.strictEqual(bad.status, 400);
  assert.match(await bad.text(), /real date/);
  const html = await (await get('/')).text();
  assert.match(html, /Dated<[\s\S]*?Due 4 Mar 2027/);
  assert.match(html, /Undated</);
  assert.doesNotMatch(html, /Broken/);
});
