const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); })));
test.after(() => server.close());

const post = (path, form = {}) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(form),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
});
const page = (path = '/') => fetch(base + path).then((res) => res.text());

test('1. the sample list shows 1 of 5 done', async () => {
  assert.match(await page(), /1 of 5 done, 4 open/);
});

test('2. a new task with a due date is saved and a bad date is refused', async () => {
  assert.strictEqual((await post('/tasks', { title: 'Book the venue', owner: 'Lee', priority: '3', due: '2000-01-01' })).status, 303);
  assert.match(await page('/?q=venue'), /Due 2000-01-01[\s\S]*Overdue/);
  assert.strictEqual((await post('/tasks', { title: 'x', due: 'soon' })).status, 400);
});

test('3. editing saves title, owner and priority and returns to the same filter', async () => {
  const res = await post('/tasks/3/edit?owner=Dana', { title: 'Update all prices', owner: 'Lee', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  assert.match(await page('/?q=all+prices'), /Update all prices<\/span>\s*<span class="owner">Lee<\/span>\s*<span class="priority p5">Urgent/);
  const bad = await post('/tasks/3/edit', { title: ' ', priority: '3' });
  assert.strictEqual(bad.status, 400);
  assert.match(await bad.text(), /A task needs a title[\s\S]*class="editing" data-id="3"/);
  assert.strictEqual((await post('/tasks/999/edit', { title: 'x' })).status, 404);
});

test('4. delete then undo brings the task back', async () => {
  const res = await post('/tasks/5/delete?q=party');
  assert.strictEqual(res.headers.get('location'), '/?q=party&undo=5');
  const after = await page('/?undo=5');
  assert.doesNotMatch(after, /data-id="5"/);
  assert.match(after, /Deleted “Plan the summer party”/);
  assert.strictEqual((await post('/tasks/5/restore')).status, 303);
  assert.match(await page(), /data-id="5"/);
  assert.strictEqual((await post('/tasks/5/restore')).status, 404);
});

test('5. search and owner filter work together over HTTP', async () => {
  const html = await page('/?q=re&owner=Omar');
  assert.match(html, /Reply to the supplier/);
  assert.doesNotMatch(html, /Renew the domain/);
});

test('6. the digest lists the overdue sample task', async () => {
  const text = await page('/digest');
  assert.match(text, /^Overdue:\n- Renew the domain \(Dana\), due \d{4}-\d{2}-\d{2}/);
});
