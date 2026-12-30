const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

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

test('the counts separate finished tasks from open ones', () => {
  const store = createStore([
    { title: 'pay rent', priority: 5 }, { title: 'order chairs', priority: 2, done: true }, { title: 'call back', priority: 4 },
  ]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('the page title shows the number of open tasks', () => {
  const store = createStore([
    { title: 'pay rent', priority: 5 }, { title: 'order chairs', priority: 2, done: true }, { title: 'call back', priority: 4 },
  ]);
  assert.match(renderPage(store.list()), /<h1>Team tasks \(2\)<\/h1>/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
