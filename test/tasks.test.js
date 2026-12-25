const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');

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

test('a task can be removed and the others stay', () => {
  const store = createStore([{ title: 'keep', priority: 3 }, { title: 'drop', priority: 4 }]);
  const [first, second] = store.list();
  assert.strictEqual(store.remove(second.id).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.remove(first.id).title, 'keep');
  assert.deepStrictEqual(store.list(), []);
});

test('removing a task that does not exist returns null', () => {
  assert.strictEqual(createStore([{ title: 'only' }]).remove(999), null);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
