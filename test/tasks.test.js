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

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

const mixed = () => createStore([
  { title: 'no owner or date', priority: 5 },
  { title: 'late', owner: 'Omar', priority: 2, due: '2027-03-01' },
  { title: 'soon', owner: 'dana', priority: 1, due: '2027-01-05' },
  { title: 'soon too', owner: 'Dana', priority: 4, due: '2027-01-05' },
  { title: 'finished', owner: 'Abe', priority: 5, due: '2026-01-01', done: true },
]).list();

test('sorting by due date puts the earliest first, undated tasks after and done tasks last', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'due')), ['soon too', 'soon', 'late', 'no owner or date', 'finished']);
});

test('sorting by owner is alphabetical whatever the case, with unowned tasks after', () => {
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'owner')), ['soon too', 'soon', 'late', 'no owner or date', 'finished']);
});

test('sorting by priority is the default', () => {
  const expected = ['no owner or date', 'soon too', 'late', 'soon', 'finished'];
  assert.deepStrictEqual(titles(sortTasks(mixed(), 'priority')), expected);
  assert.deepStrictEqual(titles(sortTasks(mixed())), expected);
});

test('a due date is optional but must be real', () => {
  assert.strictEqual(createStore().add({ title: 'a' }).due, '');
  assert.throws(() => createStore().add({ title: 'a', due: '2027-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
});

test('the page remembers the chosen order and ignores unknown ones', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://localhost:${server.address().port}/`;
  const current = async (path, cookie = '') => {
    const res = await fetch(url + path, { headers: { cookie } });
    return { sort: /sort=(\w+)" aria-current/.exec(await res.text())[1], cookie: res.headers.get('set-cookie') };
  };
  assert.strictEqual((await current('')).sort, 'priority');
  for (const sort of ['due', 'owner', 'priority']) {
    const chosen = await current(`?sort=${sort}`);
    assert.strictEqual(chosen.sort, sort);
    assert.strictEqual((await current('', chosen.cookie.split(';')[0])).sort, sort);
  }
  assert.deepStrictEqual(await current('?sort=constructor', 'sort=due'), { sort: 'due', cookie: null });
  assert.strictEqual((await current('', 'sort=nonsense')).sort, 'priority');
});
