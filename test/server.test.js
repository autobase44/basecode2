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

const owners = (html) => [...html.matchAll(/<th scope="row">([^<]*)</g)].map((match) => match[1]);
const listed = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);

test('the filters narrow the list and the owner summary, and keep the saved sort', async () => {
  const { html } = await page('/?owner=dana&status=open', 'sort=due');
  assert.deepStrictEqual(owners(html), ['Dana']);
  assert.deepStrictEqual(listed(html), ['Update the price list', 'Renew the domain']);
  assert.strictEqual(active(html), 'Due date');
  assert.match(html, /href="\/\?sort=owner&amp;owner=dana&amp;status=open"/);
});

test('no matches are explained, and unknown filters are ignored', async () => {
  assert.match((await page('/?owner=dana&status=overdue')).html, /No tasks match these filters/);
  assert.ok(listed((await page('/?owner=nobody&status=constructor')).html).length >= 5);
});

test('ticking and adding a task keep the filters, unless they would hide the new task', async () => {
  const send = async (path, form = {}) => {
    const res = await fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
    return res.headers.get('location');
  };
  assert.strictEqual(await send('/tasks/1/toggle?owner=dana&status=open'), '/?owner=dana&status=open');
  await send('/tasks/1/toggle');
  assert.strictEqual(await send('/tasks?owner=dana', { title: 'For Dana', owner: 'Dana' }), '/?owner=dana');
  assert.strictEqual(await send('/tasks?owner=dana', { title: 'For Lee', owner: 'Lee' }), '/');
});
