const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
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

test('the page shows each owner in bold and offers a Print button', () => {
  const html = renderPage([{ id: 1, title: 'pay rent', owner: 'Dana', priority: 5, done: false }]);
  assert.match(html, /<strong class="owner">Dana<\/strong>/);
  assert.match(html, /<button type="button" data-testid="print" onclick="window\.print\(\)">Print<\/button>/);
  assert.match(html, /@media print \{ \.no-print \{ display: none; \} \}/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
