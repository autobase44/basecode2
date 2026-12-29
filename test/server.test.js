const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => {
  server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
test.after(() => { server.close(); server.closeAllConnections(); });

const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });
const post = (path, form) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const selected = (html) => html.match(/<a href="\/\?sort=(\w+)" aria-current="true">/)[1];
const titles = (html) => [...html.matchAll(/class="title">([^<]*)</g)].map((match) => match[1]);

test('the list starts in priority order and saves nothing', async () => {
  const res = await get('/');
  const html = await res.text();
  assert.strictEqual(res.headers.get('set-cookie'), null);
  assert.strictEqual(selected(html), 'priority');
  assert.strictEqual(titles(html)[0], 'Renew the domain');
});

test('a chosen sort is remembered on the next plain visit', async () => {
  for (const sort of ['due', 'owner', 'priority']) {
    const chosen = await get(`/?sort=${sort}`);
    const cookie = chosen.headers.get('set-cookie').split(';')[0];
    const html = await chosen.text();
    const reloaded = await (await get('/', `other=1; ${cookie}`)).text();
    assert.strictEqual(selected(reloaded), sort);
    assert.deepStrictEqual(titles(reloaded), titles(html));
  }
});

test('an unknown sort is ignored, in the address and in the cookie', async () => {
  const res = await get('/?sort=toString', 'sort=owner');
  assert.strictEqual(res.headers.get('set-cookie'), null);
  assert.strictEqual(selected(await res.text()), 'owner');
  assert.strictEqual(selected(await (await get('/', 'sort=constructor')).text()), 'priority');
});

test('the digest does not follow the chosen sort', async () => {
  const plain = await (await get('/digest')).text();
  assert.strictEqual(plain, 'Needs attention:\n- Renew the domain (Dana)\n- Reply to the supplier (Omar)');
  assert.strictEqual(await (await get('/digest', 'sort=due')).text(), plain);
});

test('the form saves a due date, allows none and refuses a bad one', async () => {
  assert.strictEqual((await post('/tasks', { title: 'dated', due: '2027-03-04' })).status, 303);
  assert.strictEqual((await post('/tasks', { title: 'undated', due: '' })).status, 303);
  assert.strictEqual((await post('/tasks', { title: 'bad', due: '2027-02-30' })).status, 400);
  const html = await (await get('/')).text();
  assert.match(html, /dated<\/span>[^]*?<time class="due" datetime="2027-03-04">Due 4 Mar 2027<\/time>/);
  assert.ok(titles(html).includes('undated') && !titles(html).includes('bad'));
});

test('the owner table ignores the sort and follows a task being marked done', async () => {
  const table = async (path) => (await (await get(path)).text()).match(/<table[^]*<\/table>/)[0];
  const omar = (html) => html.match(/>Omar<\/th>(.*?)<\/tr>/)[1].match(/\d+/g).map(Number);
  const before = await table('/');
  for (const sort of ['due', 'owner']) assert.strictEqual(await table(`/?sort=${sort}`), before);
  assert.deepStrictEqual(omar(before), [2, 0, 1]);
  await post('/tasks/2/toggle', {});
  assert.deepStrictEqual(omar(await table('/')), [1, 1, 0]);
  await post('/tasks/2/toggle', {});
  assert.strictEqual(await table('/'), before);
});
