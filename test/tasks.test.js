const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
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

test('the page offers a search box and each task carries its title and owner to filter on', () => {
  const store = createStore([{ title: 'Renew the domain', owner: 'Dana', priority: 5 }]);
  const html = renderPage(store.list());
  assert.match(html, /data-testid="search"/);
  assert.match(html, /data-testid="clear-search" hidden/);
  assert.match(html, /data-testid="matches" hidden/);
  assert.match(html, /data-search="renew the domain dana"/);
  assert.match(html, /data-testid="empty" hidden/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
