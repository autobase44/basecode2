const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, summary } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');
const { server } = require('../server');

const titles = (tasks) => tasks.map((task) => task.title);
const NOW = '2026-12-25';

// 1. Done count
test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

// 2. Due dates and overdue
test('a task can have a due date, which must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'file taxes', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.throws(() => store.add({ title: 'bad', due: 'tomorrow' }), /YYYY-MM-DD/);
});

test('only open tasks with a past due date are overdue, and the page marks them', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'late but done', due: '2026-12-20', done: true },
    { title: 'today', due: NOW }, { title: 'later', due: '2027-01-05' },
  ]);
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, NOW))), ['late']);
  const html = renderPage(store.list(), { now: NOW });
  assert.strictEqual(html.match(/class="[^"]*overdue/g).length, 1);
  assert.match(html, /Overdue · 2026-12-20/);
  assert.match(html, /Due 2027-01-05/);
});

// 3. Edit in place
test('a task can be edited and keeps its validation', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-02-01' });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-02-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
  assert.match(renderPage(store.list()), /action="\/tasks\/1\/edit"[\s\S]*value="new"/);
});

// 4. Delete and undo
test('a deleted task can be restored with the same id', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { deleted: store.getDeleted(2) }), /Deleted “drop”[\s\S]*\/tasks\/2\/restore/);
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(store.list()), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
    { title: 'Order chairs', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), ['Renew the domain', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Order chairs']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the', owner: 'Dana' })), ['Renew the domain']);
  assert.strictEqual(filterTasks(tasks, {}).length, 3);
  const html = renderPage(tasks, { q: 'the', owner: 'Dana' });
  assert.match(html, /Showing 1 of 3/);
  assert.doesNotMatch(html, /Reply to the supplier/);
});

// 6. Digest
test('the digest lists overdue tasks before the urgent ones, without repeating them', () => {
  const tasks = createStore([
    { title: 'late urgent', owner: 'Dana', priority: 5, due: '2026-12-01' }, { title: 'late low', priority: 1, due: '2026-12-24' },
    { title: 'urgent', priority: 4 }, { title: 'late done', due: '2026-12-01', done: true },
  ]).list();
  assert.strictEqual(digest(tasks, NOW),
    'Overdue:\n- late urgent (Dana), due 2026-12-01\n- late low, due 2026-12-24\n\nNeeds attention:\n- urgent');
});

// The routes behind the forms, end to end
test('the routes edit, delete, undo and keep the filter on redirect', async (t) => {
  await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, form) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

  let res = await post('/tasks/1/edit', { title: 'Renew the domain now', owner: 'Lee', priority: '4', due: '2020-01-01', back: '/?owner=Lee' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?owner=Lee');
  let html = await (await fetch(`${base}/?owner=Lee`)).text();
  assert.match(html, /Renew the domain now/);
  assert.match(html, /class=" overdue"/);
  assert.match(await (await fetch(`${base}/digest`)).text(), /Overdue:\n- Renew the domain now \(Lee\), due 2020-01-01/);

  res = await post('/tasks/1/delete', { back: '//evil.example' });
  assert.strictEqual(res.headers.get('location'), '/?deleted=1');
  html = await (await fetch(`${base}/?deleted=1`)).text();
  assert.match(html, /Deleted “Renew the domain now”/);
  assert.strictEqual((await post('/tasks/1/restore', { back: '/' })).status, 303);
  assert.match(await (await fetch(base)).text(), /Renew the domain now/);
  assert.strictEqual((await post('/tasks/99/delete', {})).status, 404);
  assert.strictEqual((await post('/tasks/1/edit', { title: ' ' })).status, 400);
});
