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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the workload page counts the open and finished tasks of each person', () => {
  const store = createStore([
    { title: 'a', owner: 'Dana' }, { title: 'b', owner: 'Dana', done: true }, { title: 'c', owner: 'Dana', done: true },
    { title: 'd', owner: 'Omar' }, { title: 'e', owner: 'Lee', done: true },
  ]);
  const html = renderWorkload(store.list());
  assert.match(html, /<th>Person<\/th><th>Open tasks<\/th><th>Finished tasks<\/th>/);
  assert.match(html, /<td>Dana<\/td><td>1<\/td><td>2<\/td>/);
  assert.match(html, /<td>Omar<\/td><td>1<\/td><td>0<\/td>/);
  assert.match(html, /<td>Lee<\/td><td>0<\/td><td>1<\/td>/);
});
