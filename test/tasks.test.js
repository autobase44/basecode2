const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, ownerLabel } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');
const { renderDone } = require('../lib/done');
const { exportCsv } = require('../lib/export');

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

test('a task without an owner reads "Nobody yet" everywhere its owner is shown', () => {
  const tasks = [{ id: 1, title: 'call the plumber', priority: 4, owner: '', done: true }];
  assert.match(renderPage(tasks), /<span class="owner">Nobody yet<\/span>/);
  assert.match(renderDone(tasks), /call the plumber, Nobody yet/);
  assert.match(exportCsv(tasks), /"call the plumber","Nobody yet","High","yes"/);
  assert.strictEqual(ownerLabel(''), 'Nobody yet');
  assert.strictEqual(ownerLabel('Dana'), 'Dana');
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
