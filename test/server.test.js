const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(() => new Promise((resolve) => server.listen(0, () => {
  base = `http://127.0.0.1:${server.address().port}`;
  resolve();
})));
test.after(() => server.close());

const post = (path, fields = {}, referer = `${base}/`) => fetch(base + path, {
  method: 'POST', redirect: 'manual', body: new URLSearchParams(fields), headers: { referer },
});
const page = (query = '') => fetch(`${base}/${query}`).then((res) => res.text());

test('the sample list counts one done task and one overdue', async () => {
  assert.match(await page(), /1 of 5 done, 4 open, 1 overdue/);
});

test('a task added with a due date shows it', async () => {
  const res = await post('/tasks', { title: 'Book the venue', owner: 'Lee', priority: '3', dueDate: '2030-01-02' });
  assert.strictEqual(res.status, 303);
  assert.match(await page(), /value="2030-01-02" aria-label="Due date of Book the venue"/);
});

test('editing a task saves the new title, owner and priority', async () => {
  const res = await post('/tasks/3/edit', { title: 'Update all prices', owner: 'Lee', priority: '5', dueDate: '' });
  assert.strictEqual(res.status, 303);
  const html = await page();
  assert.match(html, /name="title" value="Update all prices"/);
  assert.match(html, /<select form="edit-3" class="priority p5"/);
  assert.strictEqual((await post('/tasks/3/edit', { title: ' ' })).status, 400);
});

test('deleting a task offers undo, and undo brings it back', async () => {
  const res = await post('/tasks/5/delete', {}, `${base}/?owner=Omar`);
  assert.strictEqual(res.headers.get('location'), '/?owner=Omar&undo=5');
  let html = await page('?owner=Omar&undo=5');
  assert.doesNotMatch(html, /value="Plan the summer party"/);
  assert.match(html, /Deleted “Plan the summer party”/);
  assert.strictEqual((await post('/tasks/5/restore')).status, 303);
  html = await page();
  assert.match(html, /value="Plan the summer party"/);
  assert.strictEqual((await post('/tasks/5/restore')).status, 404);
});

test('search and owner filter narrow the list together', async () => {
  const html = await page('?q=the&owner=Dana');
  assert.match(html, /value="Renew the domain"/);
  assert.doesNotMatch(html, /value="Reply to the supplier"/);
  assert.doesNotMatch(html, /value="Plan the summer party"/);
});

test('the digest lists the overdue sample task', async () => {
  const text = await fetch(`${base}/digest`).then((res) => res.text());
  assert.match(text, /^Overdue:\n- Renew the domain \(Dana\), due \d{4}-\d{2}-\d{2}/);
});
