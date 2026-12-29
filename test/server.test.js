const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path, cookie) => {
  const res = await fetch(base + path, { headers: cookie ? { cookie } : {} });
  const html = await res.text();
  return {
    html,
    cookie: res.headers.get('set-cookie'),
    current: html.match(/aria-current="true">([^<]+)/)[1],
    titles: [...html.matchAll(/class="title">([^<]+)/g)].map((match) => match[1]),
  };
};
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

test('the list starts sorted by priority and ignores unknown sorts', async () => {
  for (const [path, cookie] of [['/'], ['/?sort=nope'], ['/', 'sort=constructor']]) {
    const page = await get(path, cookie);
    assert.strictEqual(page.current, 'Priority');
    assert.strictEqual(page.titles[0], 'Renew the domain');
    assert.strictEqual(page.cookie, null);
  }
});

test('a chosen sort is remembered on the next plain visit', async () => {
  const chosen = await get('/?sort=due');
  assert.strictEqual(chosen.current, 'Due date');
  assert.strictEqual(chosen.titles[0], 'Reply to the supplier');
  const again = await get('/', `other=1; ${chosen.cookie.split(';')[0]}`);
  assert.strictEqual(again.current, 'Due date');
  assert.deepStrictEqual(again.titles, chosen.titles);
});

test('the add form saves a due date and refuses an invalid one', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Bad date', due: '2027-02-30' })).status, 400);
  assert.strictEqual((await post('/tasks', { title: 'Dated', owner: '', priority: '3', due: '2027-01-02' })).status, 303);
  assert.strictEqual((await post('/tasks', { title: 'Undated', owner: '', priority: '3', due: '' })).status, 303);
  const { html, titles } = await get('/?sort=due');
  assert.match(html, /datetime="2027-01-02">Due 2 Jan 2027</);
  assert.ok(!titles.includes('Bad date'));
  assert.strictEqual(titles[0], 'Dated');
  assert.deepStrictEqual(titles.slice(-2), ['Undated', 'Order new chairs']);
});
