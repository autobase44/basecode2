const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const page = async (path = '/', cookie = '') => {
  const res = await fetch(base + path, { headers: { cookie } });
  const html = await res.text();
  return {
    html,
    cookie: res.headers.get('set-cookie'),
    current: html.match(/aria-current="true">([^<]+)/)[1],
    titles: [...html.matchAll(/class="title">([^<]+)/g)].map((match) => match[1]),
  };
};
const post = (body) => fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams(body), redirect: 'manual' });

test('priority is the default sort', async () => {
  const { current, titles, cookie } = await page();
  assert.strictEqual(current, 'Priority');
  assert.strictEqual(titles[0], 'Renew the domain');
  assert.strictEqual(cookie, null);
});

test('a chosen sort is remembered on the next visit', async () => {
  const chosen = await page('/?sort=due');
  assert.strictEqual(chosen.current, 'Due date');
  assert.match(chosen.cookie, /^sort=due; .*Max-Age=31536000/);
  const reloaded = await page('/', `theme=x; ${chosen.cookie.split(';')[0]}`);
  assert.strictEqual(reloaded.current, 'Due date');
  assert.deepStrictEqual(reloaded.titles, chosen.titles);
  assert.strictEqual(reloaded.titles[0], 'Update the price list');
});

test('an unknown sort is ignored', async () => {
  const { current, cookie } = await page('/?sort=constructor', 'sort=nope');
  assert.strictEqual(current, 'Priority');
  assert.strictEqual(cookie, null);
  assert.strictEqual((await page('/?sort=nope', 'sort=owner')).current, 'Owner');
});

test('the digest ignores the chosen sort', async () => {
  const res = await fetch(`${base}/digest?sort=due`, { headers: { cookie: 'sort=due' } });
  assert.strictEqual(await res.text(), 'Needs attention:\n- Renew the domain (Dana)\n- Reply to the supplier (Omar)');
});

test('a task can be added with or without a due date, but not with an invalid one', async () => {
  assert.strictEqual((await post({ title: 'dated', due: '2027-01-05' })).status, 303);
  assert.strictEqual((await post({ title: 'undated', due: '' })).status, 303);
  assert.strictEqual((await post({ title: 'broken', due: '2027-02-30' })).status, 400);
  const { html, titles } = await page();
  assert.match(html, /<time class="due" datetime="2027-01-05">Due 5 Jan 2027<\/time>/);
  assert.ok(titles.includes('undated'));
  assert.ok(!titles.includes('broken'));
});
