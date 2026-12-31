const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, filterTasks } = require('../lib/tasks');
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

test('the search matches a task title or its owner', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana', priority: 5 },
    { title: 'Reply to the supplier', owner: 'Omar', priority: 4 },
    { title: 'Update the price list', owner: 'Dana', priority: 3 },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), 'dana')), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), 'SUPPLIER')), ['Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), '  ')), titles(store.list()));
  assert.deepStrictEqual(filterTasks(store.list(), 'nothing like this'), []);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
