const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary } = require('../lib/tasks');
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

test('the summary counts only the done tasks', () => {
  const store = createStore([
    { title: 'pay rent' }, { title: 'water plants', done: true }, { title: 'call back' },
  ]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('the page keeps the Team tasks heading and strikes through done tasks', () => {
  const store = createStore([{ title: 'open task' }, { title: 'finished task', done: true }]);
  const html = renderPage(store.list());
  assert.match(html, /<h1>Team tasks<\/h1>/);
  assert.match(html, /\.done \.title \{ text-decoration: line-through; \}/);
  assert.match(html, /<li class="done">[\s\S]*?finished task/);
  assert.match(html, /<li class="">[\s\S]*?open task/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
