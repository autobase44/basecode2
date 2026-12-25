const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => {
  base = `http://127.0.0.1:${server.address().port}`;
  resolve();
})));
test.after(() => server.close());

const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const page = (path = '/') => fetch(base + path).then((res) => res.text());

test('the sample data shows 1 of 5 done and one overdue task', async () => {
  const html = await page();
  assert.match(html, /1 of 5 done, 4 open/);
  assert.match(html, /class=" overdue" data-id="2"/);
});

test('adding with a due date, editing, deleting and undoing work over HTTP', async () => {
  let res = await post('/tasks?owner=Lee', { title: 'Book venue', owner: 'Lee', priority: '3', due: '2020-01-01' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Lee');
  assert.match(await page('/?owner=Lee'), /Book venue[\s\S]*Overdue · 2020-01-01/);

  res = await post('/tasks/6/edit', { title: 'Book the venue', owner: 'Omar', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  assert.match(await page('/?owner=Omar'), /Book the venue[\s\S]*Urgent/);
  assert.strictEqual((await post('/tasks/6/edit', { title: '', priority: '5' })).status, 400);

  res = await post('/tasks/6/delete?q=venue');
  assert.strictEqual(res.headers.get('location'), '/?q=venue&deleted=6');
  const afterDelete = await page('/?q=venue&deleted=6');
  assert.match(afterDelete, /Deleted “Book the venue”/);
  assert.match(afterDelete, /No tasks match/);

  assert.strictEqual((await post('/tasks/6/restore')).status, 303);
  assert.match(await page('/?q=venue'), /Book the venue/);
  assert.strictEqual((await post('/tasks/6/restore')).status, 404);
  await post('/tasks/6/delete');
});

test('search and owner filter combine on the page', async () => {
  const html = await page('/?q=price&owner=Dana');
  assert.match(html, /Update the price list/);
  assert.doesNotMatch(html, /Renew the domain|Reply to the supplier/);
});

test('the digest shows the overdue sample task', async () => {
  const text = await page('/digest');
  assert.match(text, /^Overdue:\n- Reply to the supplier \(Omar\), due \d{4}-\d{2}-\d{2}\nNeeds attention:\n- Renew the domain \(Dana\)$/);
});
