const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => new Promise((resolve) => server.close(resolve)));

const post = (path, fields) => fetch(base + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields) });
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the page shows the real done count for the sample tasks', async () => {
  assert.match(await page(), /1 of 5 done, 4 open, 1 overdue/);
});

test('adding a task with a past due date marks it overdue', async () => {
  const res = await post('/tasks', { title: 'File the taxes', owner: 'Lee', priority: '3', due: '2020-01-01' });
  assert.strictEqual(res.status, 303);
  assert.match(await page(), /Overdue · 2020-01-01/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
});

test('editing a task saves the new title, owner and priority and keeps the filter', async () => {
  const res = await post('/tasks/3/edit', { title: 'Update all prices', owner: 'Lee', priority: '5', due: '', return: 'owner=Lee' });
  assert.strictEqual(res.headers.get('location'), '/?owner=Lee');
  const html = await page('?owner=Lee');
  assert.match(html, /<span class="title">Update all prices<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p5">Urgent/);
});

test('deleting offers an undo that restores the task', async () => {
  const res = await post('/tasks/5/delete', {});
  assert.strictEqual(res.headers.get('location'), '/?undo=5');
  let html = await page('?undo=5');
  assert.ok(!html.includes('<span class="title">Plan the summer party'));
  assert.match(html, /Deleted “Plan the summer party”/);
  assert.strictEqual((await post('/tasks/5/restore', {})).status, 303);
  html = await page();
  assert.ok(html.includes('<span class="title">Plan the summer party'));
  assert.strictEqual((await post('/tasks/5/restore', {})).status, 404);
});

test('search and owner filter work together on the page', async () => {
  const html = await page('?q=re&owner=Dana');
  assert.ok(html.includes('Renew the domain'));
  assert.ok(!html.includes('Reply to the supplier'), 'other owner hidden');
  assert.ok(!html.includes('<span class="title">Update all prices'), 'owner changed to Lee in the edit test');
});

test('the digest shows overdue tasks', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n- Reply to the supplier \(Omar\), due \d{4}-\d{2}-\d{2}\n- File the taxes \(Lee\), due 2020-01-01/);
});
