const test = require('node:test');
const assert = require('node:assert');
const { createStore, searchTasks, sortTasks } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');
const { server } = require('../server');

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

test('search matches part of the title or owner in any letter case', () => {
  const tasks = createStore([{ title: 'Pay rent', owner: 'Dana' }, { title: 'Call Dana back', owner: 'Omar' }, { title: 'Water plants' }]).list();
  assert.deepStrictEqual(titles(searchTasks(tasks, ' RENT ')), ['Pay rent']);
  assert.deepStrictEqual(titles(searchTasks(tasks, 'omar')), ['Call Dana back']);
  assert.deepStrictEqual(titles(searchTasks(tasks, 'dana')), ['Pay rent', 'Call Dana back']);
  assert.strictEqual(searchTasks(tasks, '').length, 3);
});

test('a search with no matches says so and escapes the search text', () => {
  const html = renderPage(createStore([{ title: 'Pay rent' }]).list(), '"><script>');
  assert.match(html, /No tasks match “&quot;&gt;&lt;script&gt;”/);
  assert.doesNotMatch(html, /<script>/);
});

test('toggling a task keeps the search', async (t) => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  t.after(() => server.close());
  const url = `http://localhost:${server.address().port}/tasks/1/toggle`;
  const toggle = async (search) => (await fetch(url + search, { method: 'POST', redirect: 'manual' })).headers.get('location');
  assert.strictEqual(await toggle('?q=price%20%26%20list'), '/?q=price%20%26%20list');
  assert.strictEqual(await toggle(''), '/');
});

test('the page counts the matches and offers Clear only while searching', () => {
  const tasks = createStore([{ title: 'Pay rent', owner: 'Dana' }, { title: 'Call back', owner: 'Dana' }]).list();
  assert.match(renderPage(tasks, 'dana'), /2 tasks match “dana”/);
  assert.match(renderPage(tasks, 'rent'), /1 task matches “rent”/);
  assert.match(renderPage(tasks, 'zzz'), />Clear</);
  assert.doesNotMatch(renderPage(tasks), />Clear<|data-testid="matches"/);
});
