const test = require('node:test');
const assert = require('node:assert');
const { createStore, summary, isOverdue, filterTasks } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');
const { createServer } = require('../server');

const TODAY = '2026-12-25';
const titles = (tasks) => tasks.map((task) => task.title);

// 1. Done count
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), TODAY), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list(), { today: TODAY }), /1 of 3 done, 2 open</);
});

// 2. Due dates
test('a task keeps a valid due date and rejects a bad one', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'x', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'y' }).due, '');
  assert.throws(() => store.add({ title: 'z', due: '2026-02-30' }), /Due date/);
  assert.throws(() => store.add({ title: 'z', due: 'tomorrow' }), /Due date/);
});

test('only open tasks with a past due date are overdue, and the page marks them', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-24' }, { title: 'today', due: TODAY }, { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, TODAY))), ['late']);
  const html = renderPage(store.list(), { today: TODAY });
  assert.match(html, /<li class="overdue" data-task-id="1">[\s\S]*?Due 2026-12-24[\s\S]*?Overdue<\/span>/);
  assert.strictEqual((html.match(/class="badge"/g) || []).length, 1);
  assert.match(html, /1 overdue/);
});

// 3. Editing
test('a task can be edited and keeps its validation', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-01-02' });
  assert.deepStrictEqual({ ...task }, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-01-02', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  assert.strictEqual(store.remove(1).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.strictEqual(store.restore(1).id, 1);
  assert.deepStrictEqual(titles(store.list()).sort(), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(42), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'the' })), ['Renew the domain', 'Update the price list', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'price', owner: 'Omar' })), []);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Omar' })), ['Reply to the supplier']);
  const html = renderPage(store.list(), { q: 'price', owner: 'Dana', today: TODAY });
  assert.match(html, /Showing 1 of 3 tasks/);
  assert.match(html, /<option value="Dana" selected>/);
});

// 6. Digest
test('the digest lists overdue tasks before the urgent ones', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'file taxes', owner: 'Omar', priority: 2, due: '2026-12-20' },
    { title: 'old, done', due: '2026-12-01', done: true }, { title: 'later', due: '2027-01-10' },
  ]);
  assert.strictEqual(digest(store.list(), TODAY), 'Overdue:\n- file taxes (Omar), due 2026-12-20\n\nNeeds attention:\n- pay rent (Dana)');
  assert.strictEqual(digest([], TODAY), 'Nothing urgent today.');
});

// The HTTP routes end to end
test('the routes add, edit, delete, undo and filter', async (t) => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const server = createServer(store).listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, fields) => fetch(base + path, { method: 'POST', body: new URLSearchParams(fields), redirect: 'manual' });

  let res = await post('/tasks', { title: 'b', owner: 'Lee', priority: '4', due: '2020-01-01', filter_q: 'x', filter_owner: 'Lee' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?q=x&owner=Lee');
  assert.strictEqual(store.list()[1].due, '2020-01-01');

  res = await post('/tasks/2/edit', { title: 'b2', owner: 'Omar', priority: '5', due: '' });
  assert.strictEqual(res.status, 303);
  assert.deepStrictEqual({ ...store.list()[1] }, { id: 2, title: 'b2', owner: 'Omar', priority: 5, due: '', done: false });
  assert.strictEqual((await post('/tasks/2/edit', { title: '', priority: '3' })).status, 400);

  res = await post('/tasks/1/delete', {});
  assert.strictEqual(res.headers.get('location'), '/?undo=1');
  assert.match(await (await fetch(`${base}/?undo=1`)).text(), /Deleted “a”[\s\S]*action="\/tasks\/1\/restore"/);
  assert.strictEqual((await post('/tasks/1/restore', {})).status, 303);
  assert.strictEqual(store.list().length, 2);
  assert.strictEqual((await post('/tasks/9/delete', {})).status, 404);

  const html = await (await fetch(`${base}/?q=b2&owner=Omar`)).text();
  assert.match(html, /Showing 1 of 2 tasks/);
});
