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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('restoring a task puts it back on the list and never finishes an open one', () => {
  const store = createStore([{ title: 'chairs', done: true }]);
  assert.strictEqual(store.restore(1).done, false);
  assert.strictEqual(store.restore(1).done, false);
  assert.strictEqual(store.restore(99), null);
});

test('the archive lists only finished tasks, each with a restore button', () => {
  const html = renderArchive(createStore([{ title: 'open one' }, { title: 'finished one', done: true }]).list());
  assert.match(html, /finished one/);
  assert.match(html, /action="\/archive\/2\/restore"/);
  assert.doesNotMatch(html, /open one/);
});

test('the archive says so when nothing is finished', () => {
  assert.match(renderArchive(createStore([{ title: 'open one' }]).list()), /No finished tasks yet/);
});
