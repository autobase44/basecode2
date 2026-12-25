const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const get = (path) => fetch(base + path).then((res) => res.text());
const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });
const titlesOn = (html) => [...html.matchAll(/name="title" value="([^"]*)"/g)].map((match) => match[1]);

test('the page counts done tasks correctly', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('the sample overdue task is marked on the page and in the digest', async () => {
  const html = await get('/');
  const overdueRow = html.match(/<li class="overdue"[\s\S]*?<\/li>/)[0];
  assert.match(overdueRow, /Reply to the supplier/);
  assert.match(overdueRow, /Overdue/);
  assert.match(await get('/digest'), /^Overdue:\n- Reply to the supplier \(Omar, due \d{4}-\d{2}-\d{2}\)/);
});

test('search and owner filter work together and survive a form post', async () => {
  const html = await get('/?q=the&owner=Dana');
  assert.deepStrictEqual(titlesOn(html), ['Renew the domain', 'Update the price list']);
  const res = await post('/tasks/1/toggle', { back: '?q=the&owner=Dana' });
  assert.strictEqual(res.headers.get('location'), '/?q=the&owner=Dana');
  await post('/tasks/1/toggle', {});
});

test('a task can be added with a due date and edited in place', async () => {
  await post('/tasks', { title: 'Write report', owner: 'Lee', priority: '2', due: '2020-01-01' });
  assert.match(await get('/'), /value="Write report"[\s\S]*?value="2020-01-01"[\s\S]*?Overdue/);
  const res = await post('/tasks/6/edit', { title: 'Write the report', owner: 'Dana', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  const html = await get('/');
  assert.match(html, /value="Write the report"[\s\S]*?value="Dana"[\s\S]*?<option value="5" selected>/);
  assert.strictEqual((await post('/tasks/6/edit', { title: ' ', priority: '3' })).status, 400);
});

test('a deleted task disappears and comes back with undo', async () => {
  const res = await post('/tasks/6/delete', { back: '?owner=Dana' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana&undo=6');
  const html = await get('/?owner=Dana&undo=6');
  assert.ok(!titlesOn(html).includes('Write the report'));
  assert.match(html, /Deleted “Write the report”[\s\S]*?Undo/);
  await post('/tasks/6/restore', {});
  assert.ok(titlesOn(await get('/')).includes('Write the report'));
  assert.doesNotMatch(await get('/?undo=6'), /Deleted/);
});
