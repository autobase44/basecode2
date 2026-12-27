const test = require('node:test');
const assert = require('node:assert');

test('the running service refuses a task without a title', async () => {
  const response = await fetch('http://localhost:3000/tasks', { method: 'POST', body: new URLSearchParams({ title: ' ' }) });
  assert.strictEqual(response.status, 400);
});
