const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderWorkload } = require('../lib/workload');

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

test('the workload page counts each person\'s finished tasks', () => {
  const store = createStore([
    { title: 'a', owner: 'Dana', priority: 3 },
    { title: 'b', owner: 'Dana', priority: 3, done: true },
    { title: 'c', owner: 'Lee', priority: 3, done: true },
    { title: 'd', owner: 'Lee', priority: 3, done: true },
    { title: 'e', owner: 'Omar', priority: 3 },
  ]);
  const html = renderWorkload(store.list());
  assert.match(html, /<tr><td>Dana<\/td><td>1<\/td><td>1<\/td><\/tr>/);
  assert.match(html, /<tr><td>Lee<\/td><td>0<\/td><td>2<\/td><\/tr>/);
  assert.match(html, /<tr><td>Omar<\/td><td>1<\/td><td>0<\/td><\/tr>/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
