const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, openAgeLabel, DAY_MS } = require('../lib/tasks');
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

test('a task counts the full days it has been open', () => {
  const now = Date.now();
  const store = createStore([
    { title: 'opened today', openedAt: now },
    { title: 'opened yesterday', openedAt: now - DAY_MS },
    { title: 'opened three days ago', openedAt: now - 3 * DAY_MS },
  ]);
  const [fresh, yesterday, older] = store.list();
  assert.strictEqual(openAgeLabel(fresh, now), 'today');
  assert.strictEqual(openAgeLabel(yesterday, now), '1 day');
  assert.strictEqual(openAgeLabel(older, now), '3 days');
});

test('the list shows the age behind open tasks only', () => {
  const now = Date.now();
  const html = renderPage(createStore([
    { title: 'still open', openedAt: now - 3 * DAY_MS },
    { title: 'finished', done: true, openedAt: now - 5 * DAY_MS },
  ]).list(), now);
  assert.match(html, /still open<\/span>[\s\S]*<span class="age">3 days<\/span>/);
  assert.doesNotMatch(html, /5 days/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
