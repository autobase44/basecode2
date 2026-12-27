const test = require('node:test');
const assert = require('node:assert');
const { renderArchive } = require('../lib/archive');
const { createStore } = require('../lib/tasks');

test('the archived page offers to bring a task back', () => {
  const html = renderArchive([{ id: 1, title: 'done task', priority: 3, done: true }]);
  assert.match(html, /<button>Bring back<\/button>/);
  assert.doesNotMatch(html, /Restore/);
});

test('restoring a task puts it back on the list', () => {
  const store = createStore([{ title: 'done task', priority: 3, done: true }]);
  const [task] = store.list();
  assert.strictEqual(store.restore(task.id).done, false);
  assert.strictEqual(store.restore(task.id), null);
});
