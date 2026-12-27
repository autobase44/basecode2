const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderArchive } = require('../lib/archive');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the archived page offers to bring a task back', () => {
  const store = createStore([{ title: 'done thing', priority: 3, done: true }]);
  const html = renderArchive(store.list());
  assert.match(html, /<button>Bring back<\/button>/);
  assert.ok(!html.includes('Restore'));
});

test('bringing a task back puts it on the open list', () => {
  const store = createStore([{ title: 'done thing', priority: 3, done: true }]);
  const [task] = store.list();
  assert.strictEqual(store.restore(task.id).done, false);
  assert.strictEqual(store.restore(999), null);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
