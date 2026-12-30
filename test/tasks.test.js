const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');

const { server } = require('../server');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.deepStrictEqual(summary(createStore([{ title: 'a' }]).list()), { total: 1, done: 0, open: 1 });
  assert.deepStrictEqual(summary([]), { total: 0, done: 0, open: 0 });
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

test('sorting by due date puts the soonest first and tasks without one last', () => {
  const store = createStore([
    { title: 'none', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'soon', due: '2026-12-31' },
    { title: 'soon urgent', due: '2026-12-31', priority: 5 }, { title: 'done', due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['soon urgent', 'soon', 'later', 'none', 'done']);
});

test('sorting by owner ignores case and puts tasks without an owner last', () => {
  const store = createStore([
    { title: 'none', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'dana low', owner: 'dana', priority: 1 },
    { title: 'dana high', owner: 'Dana', priority: 4 }, { title: 'done', owner: 'Abe', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana high', 'dana low', 'omar', 'none', 'done']);
});

test('an unknown sort falls back to priority', () => {
  const store = createStore([{ title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'constructor')), ['urgent', 'low']);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'a', due: '2026-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
  assert.strictEqual(createStore().add({ title: 'a', due: '2028-02-29' }).due, '2028-02-29');
});

test('the chosen sort is saved in a cookie and used on the next load', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const current = async (cookie) => (await (await fetch(url, { headers: { cookie } })).text()).match(/aria-current="true">([^<]+)/)[1];

  const chosen = await fetch(`${url}?sort=owner`, { redirect: 'manual' });
  assert.strictEqual(chosen.status, 303);
  const cookie = chosen.headers.get('set-cookie').split(';')[0];
  assert.strictEqual(await current(`other=1; ${cookie}`), 'Owner');
  assert.strictEqual(await current(''), 'Priority');
  assert.strictEqual(await current('task_sort=nonsense'), 'Priority');
});
