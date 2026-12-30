const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

const active = (html) => /aria-current="true">([^<]+)</.exec(html)[1];
let base;

test.before(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const page = async (path, cookie = '') => {
  const res = await fetch(base + path, { headers: { cookie } });
  return { html: await res.text(), cookie: res.headers.get('set-cookie') };
};
const post = (form) => fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

test('the chosen sort is remembered on the next load', async () => {
  assert.strictEqual(active((await page('/')).html), 'Priority');
  const chosen = await page('/?sort=due');
  assert.strictEqual(active(chosen.html), 'Due date');
  assert.strictEqual(active((await page('/', `other=1; ${chosen.cookie.split(';')[0]}`)).html), 'Due date');
});

test('an unknown sort falls back to priority and is not saved', async () => {
  const unknown = await page('/?sort=constructor');
  assert.strictEqual(active(unknown.html), 'Priority');
  assert.strictEqual(unknown.cookie, null);
  assert.strictEqual(active((await page('/', 'sort=constructor')).html), 'Priority');
});

test('the form adds a task with or without a due date and refuses a bad one', async () => {
  assert.strictEqual((await post({ title: 'Dated task', due: '2027-03-09' })).status, 303);
  assert.strictEqual((await post({ title: 'Undated task', due: '' })).status, 303);
  assert.strictEqual((await post({ title: 'Bad task', due: '2027-02-30' })).status, 400);
  const { html } = await page('/');
  assert.match(html, /Dated task[\s\S]*?Due 9 Mar 2027/);
  assert.match(html, /Undated task/);
  assert.doesNotMatch(html, /Bad task/);
});
