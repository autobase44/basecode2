const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the sample list counts one task done', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('adding, editing, deleting and restoring a task over HTTP', async () => {
  let res = await post('/tasks', { title: 'Book the venue', owner: 'Lee', priority: '4', due: '2000-01-01' });
  assert.strictEqual(res.status, 303);
  assert.match(await page(), /class="overdue" data-task-id="6"[\s\S]*Overdue · 2000-01-01/);

  res = await post('/tasks/6/edit?q=venue', { title: 'Book the hall', owner: 'Omar', priority: '5', due: '' });
  assert.strictEqual(res.headers.get('location'), '/?q=venue');
  const edited = await page('?q=hall&owner=Omar');
  assert.match(edited, /Book the hall<\/span>\s*<span class="owner">Omar<\/span>\s*<span class="priority p5">Urgent/);
  assert.doesNotMatch(edited, /Plan the summer party/);

  res = await post('/tasks/6/delete');
  assert.strictEqual(res.headers.get('location'), '/?deleted=6');
  const afterDelete = await page('?deleted=6');
  assert.doesNotMatch(afterDelete, /data-task-id="6"/);
  assert.match(afterDelete, /Deleted “Book the hall”/);

  await post('/tasks/6/restore');
  assert.match(await page(), /data-task-id="6"/);
  assert.strictEqual((await post('/tasks/6/restore')).status, 404);
  await post('/tasks/6/delete');
});

test('the digest shows the overdue sample task', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n- Renew the domain \(Dana\), due \d{4}-\d{2}-\d{2}\n\nNeeds attention:\n- Reply to the supplier \(Omar\)$/);
});
