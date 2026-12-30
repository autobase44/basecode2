const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.closeAllConnections();
  server.close();
});

const page = async (cookie = '') => (await fetch(`${base}/`, { headers: { cookie } })).text();
const selected = (html) => /aria-current="true">([^<]+)</.exec(html)[1];
const titles = (html) => [...html.matchAll(/class="title">([^<]+)</g)].map((match) => match[1]);

test('the chosen sort is remembered on the next load', async () => {
  const response = await fetch(`${base}/?sort=due`, { redirect: 'manual' });
  assert.strictEqual(response.status, 303);
  assert.match(response.headers.get('set-cookie'), /Max-Age=/);
  const html = await page(response.headers.get('set-cookie').split(';')[0]);
  assert.strictEqual(selected(html), 'Due date');
  assert.deepStrictEqual(titles(html).slice(0, 3), ['Reply to the supplier', 'Update the price list', 'Renew the domain']);
});

test('no choice or an unknown one sorts by priority', async () => {
  assert.strictEqual(selected(await page()), 'Priority');
  assert.strictEqual(selected(await page('sort=constructor')), 'Priority');
  const response = await fetch(`${base}/?sort=nope`);
  assert.strictEqual(response.headers.get('set-cookie'), null);
  assert.strictEqual(selected(await response.text()), 'Priority');
});

test('the form saves a due date and rejects one that is not real', async () => {
  const post = (due) => fetch(`${base}/tasks`, { method: 'POST', body: new URLSearchParams({ title: 'Dated', due }) });
  assert.match(await (await post('2027-01-31')).text(), /<time class="due" datetime="2027-01-31">Due 31 Jan 2027</);
  const rejected = await post('2027-02-30');
  assert.strictEqual(rejected.status, 400);
  assert.match(await rejected.text(), /must be a real date/);
});
