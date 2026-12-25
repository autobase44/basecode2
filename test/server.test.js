const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

test('POST /tasks/:id/delete removes the task and returns to the list', async (t) => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  await fetch(`${base}/tasks`, {
    method: 'POST',
    body: new URLSearchParams({ title: 'temp delete me', priority: '3' }),
    redirect: 'manual',
  });

  const before = await (await fetch(`${base}/`)).text();
  const id = before.match(/\/tasks\/(\d+)\/toggle"><button aria-label="Toggle temp delete me"/)[1];

  const removed = await fetch(`${base}/tasks/${id}/delete`, { method: 'POST', redirect: 'manual' });
  assert.strictEqual(removed.status, 303);
  assert.strictEqual(removed.headers.get('location'), '/');

  const after = await (await fetch(`${base}/`)).text();
  assert.ok(!after.includes('temp delete me'));

  const missing = await fetch(`${base}/tasks/${id}/delete`, { method: 'POST', redirect: 'manual' });
  assert.strictEqual(missing.status, 404);
});
