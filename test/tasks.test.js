const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, openByOwner } = require('../lib/tasks');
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

test('each owner is counted with only their open tasks, most open first', () => {
  const store = createStore([
    { title: 'a', owner: 'Dana' }, { title: 'b', owner: 'Omar' }, { title: 'c', owner: 'Dana' },
    { title: 'd', owner: 'Dana', done: true }, { title: 'e' },
  ]);
  assert.deepStrictEqual(openByOwner(store.list()), [{ owner: 'Dana', open: 2 }, { owner: 'Omar', open: 1 }]);
});

test('the page shows the open count per owner under the list', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana' }, { title: 'call back', owner: 'Omar' }, { title: 'order chairs', owner: 'Dana', done: true },
  ]);
  const html = renderPage(store.list());
  assert.match(html, /data-testid="open-by-owner">Open by owner: Dana 1 · Omar 1</);
  assert.ok(html.indexOf('Open by owner:') > html.indexOf('</ul>'));
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
