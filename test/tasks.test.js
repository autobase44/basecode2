const test = require('node:test');
const assert = require('node:assert');
const {
  cleanFilter, createStore, filterTasks, ownerSummary, sortTasks, summary,
} = require('../lib/tasks');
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
});

test('the list sorts by due date, with undated tasks after dated ones and done tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'done', due: '2026-01-01', done: true },
    { title: 'sooner', due: '2027-01-15', priority: 1 }, { title: 'later but urgent', due: '2027-02-01', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'later but urgent', 'later', 'undated', 'done']);
});

test('the list sorts by owner in any letter case, with unowned tasks after owned ones', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'omar', owner: 'Omar', priority: 5 }, { title: 'dana low', owner: 'dana', priority: 1 },
    { title: 'dana high', owner: 'Dana', priority: 4 }, { title: 'done', owner: 'Abe', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana high', 'dana low', 'omar', 'nobody', 'done']);
});

test('an unknown order falls back to priority', () => {
  const store = createStore([{ title: 'low', priority: 1 }, { title: 'high', priority: 4 }]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'constructor')), ['high', 'low']);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'a', due: '2027-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
  assert.strictEqual(createStore().add({ title: 'a', due: '2027-02-28' }).due, '2027-02-28');
});

test('the page remembers the picked order on the next visit', async (t) => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://localhost:${server.address().port}/`;
  const visit = async (path, cookie = '') => {
    const res = await fetch(url + path, { headers: { cookie } });
    const html = await res.text();
    return {
      cookie: res.headers.get('set-cookie'),
      current: html.match(/aria-current="true">([^<]*)/)[1],
      first: html.match(/class="title">([^<]*)/)[1],
    };
  };
  assert.deepStrictEqual(await visit(''), { cookie: null, current: 'Priority', first: 'Renew the domain' });
  const picked = await visit('?sort=due');
  assert.strictEqual(picked.first, 'Update the price list');
  const again = await visit('', `other=1; ${picked.cookie.split(';')[0]}`);
  assert.deepStrictEqual(again, { cookie: null, current: 'Due date', first: 'Update the price list' });
  assert.strictEqual((await visit('?sort=nonsense', 'sort=broken')).current, 'Priority');
});

const owned = () => createStore([
  { title: 'late', owner: 'Omar', priority: 5, due: '2027-01-09' }, { title: 'due today', owner: 'omar ', priority: 4, due: '2027-01-10' },
  { title: 'late but done', owner: 'Dana', priority: 5, due: '2027-01-01', done: true }, { title: 'undated', owner: 'Dana' },
  { title: 'nobody', priority: 5, due: '2027-01-01' },
]).list();
const counts = (tasks) => ownerSummary(tasks, '2027-01-10').map((row) => [row.owner, row.open, row.done, row.overdue]);

test('the owner summary counts open, done and overdue tasks, with unowned tasks last', () => {
  assert.deepStrictEqual(counts(owned()), [['Dana', 1, 1, 0], ['Omar', 2, 0, 1], ['', 1, 0, 1]]);
});

test('the owner summary follows the owner and priority filters', () => {
  assert.deepStrictEqual(counts(filterTasks(owned(), { priority: '5' })), [['Dana', 0, 1, 0], ['Omar', 1, 0, 1], ['', 1, 0, 1]]);
  assert.deepStrictEqual(counts(filterTasks(owned(), { owner: 'omar' })), [['Omar', 2, 0, 1]]);
  assert.deepStrictEqual(counts(filterTasks(owned(), { owner: '(none)' })), [['', 1, 0, 1]]);
  assert.deepStrictEqual(counts(filterTasks(owned(), { owner: 'omar', priority: '4' })), [['omar', 1, 0, 0]]);
});

test('unknown filter values are ignored', () => {
  assert.deepStrictEqual(cleanFilter(owned(), { owner: 'nobody here', priority: '9' }), {});
  assert.deepStrictEqual(cleanFilter(owned(), { owner: 'OMAR', priority: '5' }), { owner: 'omar', priority: '5' });
});

test('the page filters the list and the owner summary, and keeps the filter after adding and toggling', async (t) => {
  await new Promise((resolve) => { server.listen(0, resolve); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://localhost:${server.address().port}`;
  const html = await (await fetch(`${url}/?owner=dana&priority=5`)).text();
  assert.deepStrictEqual([...html.matchAll(/class="title">([^<]*)/g)].map((match) => match[1]), ['Renew the domain']);
  assert.match(html, /<tr><th scope="row">Dana<\/th><td>1<\/td><td>0<\/td><td>0<\/td><\/tr><\/tbody>/);
  assert.match(html, /1 of 5 done, 4 open/);
  const post = async (path, body) => (await fetch(url + path, { method: 'POST', body, redirect: 'manual' })).headers.get('location');
  const toggle = html.match(/action="(\/tasks\/\d+\/toggle[^"]*)"/)[1].replaceAll('&amp;', '&');
  assert.strictEqual(await post(toggle), '/?owner=dana&priority=5');
  assert.strictEqual(await post('/tasks?owner=dana', new URLSearchParams({ title: '<b>', owner: 'A&B "x"' })), '/?owner=dana');
  const escaped = await (await fetch(`${url}/?owner=${encodeURIComponent('a&b "x"')}`)).text();
  assert.match(escaped, /<th scope="row">A&amp;B &quot;x&quot;<\/th><td>1<\/td>/);
});
