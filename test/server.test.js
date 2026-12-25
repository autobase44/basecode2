const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, form = {}, referer) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(form),
  headers: referer ? { referer: base + referer } : {},
});
const page = async (path = '/') => (await fetch(base + path)).text();

test('the page counts the one done sample task', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('editing a task saves its new title, owner and priority', async () => {
  const res = await post('/tasks/3/edit', { title: 'Update prices', owner: 'Lee', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  assert.match(await page(), /data-id="3">[\s\S]*?Update prices<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p5">Urgent/);
  assert.strictEqual((await post('/tasks/3/edit', { title: '', priority: '3' })).status, 400);
});

test('deleting a task offers an undo that restores it', async () => {
  const res = await post('/tasks/5/delete');
  assert.strictEqual(res.headers.get('location'), '/?deleted=5');
  const html = await page('/?deleted=5');
  assert.doesNotMatch(html, /data-id="5"/);
  assert.match(html, /action="\/tasks\/5\/restore"/);
  await post('/tasks/5/restore');
  assert.match(await page(), /data-id="5"/);
});

test('search and owner filter combine and survive actions', async () => {
  const html = await page('/?q=the&owner=Omar');
  assert.match(html, /Plan the summer party/);
  assert.match(html, /Reply to the supplier/);
  assert.doesNotMatch(html, /Renew the domain|Order new chairs/);
  const res = await post('/tasks/5/toggle', {}, '/?q=the&owner=Omar');
  assert.strictEqual(res.headers.get('location'), '/?q=the&owner=Omar');
  await post('/tasks/5/toggle');
});

test('the digest shows the overdue sample task', async () => {
  assert.match(await (await fetch(`${base}/digest`)).text(), /^Overdue:\n- Renew the domain \(Dana\), due \d{4}-\d{2}-\d{2}/);
});
