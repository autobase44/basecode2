const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, filterTasks, ownerSummary } = require('../lib/tasks');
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

const DAY = '2027-01-15';
const teamTasks = () => createStore([
  { title: 'nobody', due: '2027-01-01' }, { title: 'late', owner: 'Dana', due: '2027-01-14' },
  { title: 'today', owner: 'dana ', due: DAY }, { title: 'done late', owner: 'Dana', due: '2027-01-01', done: true },
  { title: 'undated', owner: 'Ada' }, { title: 'named none', owner: 'none' },
]).list();
const counts = (tasks) => ownerSummary(tasks, DAY).map(({ name, open, done, overdue }) => [name, open, done, overdue]);

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  assert.deepStrictEqual(counts(teamTasks()), [['Ada', 1, 0, 0], ['Dana', 2, 1, 1], ['none', 1, 0, 0], ['No owner', 1, 0, 1]]);
  assert.deepStrictEqual(counts([]), []);
});

test('the filters combine and the owner summary follows them', () => {
  const pick = (filters) => filterTasks(teamTasks(), filters, DAY);
  assert.strictEqual(pick({}).length, 6);
  assert.deepStrictEqual(titles(pick({ owner: 'none' })), ['nobody']);
  assert.deepStrictEqual(titles(pick({ owner: 'owner:none' })), ['named none']);
  assert.deepStrictEqual(titles(pick({ status: 'overdue' })), ['nobody', 'late']);
  assert.deepStrictEqual(counts(pick({ status: 'done' })), [['Dana', 0, 1, 0]]);
  assert.deepStrictEqual(counts(pick({ owner: 'owner:dana', status: 'open' })), [['Dana', 2, 0, 1]]);
});

test('the page shows the same filtered tasks in the list and the owner summary, and escapes names', () => {
  const tasks = createStore([{ title: 'a', owner: '<b>"x"' }, { title: 'b', owner: 'Lee', done: true }]).list();
  const html = renderPage(tasks, { owner: 'owner:<b>"x"' });
  assert.match(html, /<tbody><tr><th scope="row">&lt;b&gt;&quot;x&quot;<\/th><td>1<\/td><td>0<\/td><td>0<\/td><\/tr><\/tbody>/);
  assert.strictEqual(html.match(/<li /g).length, 1);
  assert.match(html, /1 of 2 done, 1 open/);
  assert.ok(!html.includes('<b>'));
  assert.match(renderPage(tasks, { owner: 'owner:lee', status: 'open' }), /No tasks to show/);
  assert.strictEqual(renderPage(tasks, { owner: 'owner:gone' }).match(/<li /g).length, 2);
});

test('the filters are saved in cookies next to the sort', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const selected = async (cookie) => [...(await (await fetch(url, { headers: { cookie } })).text())
    .matchAll(/<select name="(?:owner|status)"[^>]*>.*?value="([^"]*)" selected/g)].map((match) => match[1]);

  const response = await fetch(`${url}?owner=owner%3Aomar&status=overdue`, { redirect: 'manual' });
  assert.strictEqual(response.status, 303);
  const saved = response.headers.getSetCookie().map((entry) => entry.split(';')[0]);
  assert.strictEqual(saved.length, 2);
  assert.deepStrictEqual(await selected(['task_sort=due', ...saved].join('; ')), ['owner:omar', 'overdue']);
  assert.deepStrictEqual(await selected('task_owner=%E0%A4%A; task_status=nonsense'), ['', 'all']);
});
