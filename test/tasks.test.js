const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary } = require('../lib/tasks');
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

test('the summary counts the finished tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('restoring an archived task puts it back on the list', () => {
  const store = createStore([{ title: 'finished', priority: 2, done: true }, { title: 'open', priority: 2 }]);
  const finished = store.list().find((task) => task.title === 'finished');
  assert.strictEqual(store.restore(finished.id).done, false);
  assert.strictEqual(store.list().find((task) => task.title === 'finished').done, false);
  assert.strictEqual(store.restore(999), null);
});

test('the archive page lists only the finished tasks, each with a restore button', () => {
  const store = createStore([{ title: 'finished', done: true }, { title: 'still open' }]);
  const finished = store.list().find((task) => task.title === 'finished');
  const html = renderArchive(store.list());
  assert.match(html, /finished/);
  assert.match(html, new RegExp(`action="/archive/${finished.id}/restore"`));
  assert.doesNotMatch(html, /still open/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
