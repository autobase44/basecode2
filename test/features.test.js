const test = require('node:test');
const assert = require('node:assert');
const { createStore, summary, isOverdue, filterTasks } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');
const { createApp } = require('../server');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

// 1. Done count
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list(), { on: TODAY }), /1 of 3 done, 2 open/);
});

// 2. Due dates and overdue
test('a task can have a due date, and a bad one is refused', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'pay', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.throws(() => store.add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
});

test('an open task past its due date is overdue; done or future ones are not', () => {
  assert.strictEqual(isOverdue({ done: false, due: '2026-12-24' }, TODAY), true);
  assert.strictEqual(isOverdue({ done: false, due: TODAY }, TODAY), false);
  assert.strictEqual(isOverdue({ done: true, due: '2026-12-01' }, TODAY), false);
  assert.strictEqual(isOverdue({ done: false, due: '' }, TODAY), false);
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-12-01' }, { title: 'later', due: '2027-01-10' }]);
  const html = renderPage(store.list(), { on: TODAY });
  assert.match(html, /<li class=" overdue" data-id="1">[\s\S]*Due 2026-12-01[\s\S]*Overdue<\/span>/);
  assert.match(html, /<li class="" data-id="2">[\s\S]*Due 2027-01-10/);
  assert.strictEqual(html.match(/class="badge"/g).length, 1);
});

// 3. Editing
test('a task title, owner, priority and due date can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const task = store.update(1, { title: ' new ', owner: 'Omar', priority: 5, due: '2027-01-01' });
  assert.deepStrictEqual({ ...task }, { id: 1, title: 'new', owner: 'Omar', priority: 5, due: '2027-01-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with the same id', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  assert.strictEqual(store.remove(1).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.strictEqual(store.restore(1).id, 1);
  assert.deepStrictEqual(titles(store.list()).sort(), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(99), null);
});

test('the page offers Undo for the task just deleted', () => {
  const html = renderPage([], { deleted: { id: 7, title: 'gone' }, on: TODAY });
  assert.match(html, /Deleted “gone”[\s\S]*action="\/tasks\/7\/restore"[\s\S]*Undo/);
});

// 5. Search and owner filter
test('search and owner filter work together', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]);
  const tasks = store.list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the' })).length, 3);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  const html = renderPage(tasks, { q: 'price', owner: 'Dana', on: TODAY });
  assert.match(html, /Showing 1 of 3/);
  assert.match(html, /<option value="Dana" selected>/);
  assert.match(html, /action="\/tasks\/2\/edit\?q=price&amp;owner=Dana"/);
});

// 6. Digest
test('the digest lists overdue tasks first, with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'file taxes', priority: 2, due: '2026-12-24' },
    { title: 'call back', priority: 4, due: '2027-01-05' },
    { title: 'old done', priority: 5, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana, due 2026-12-20)\n- file taxes (due 2026-12-24)\n\nNeeds attention:\n- call back');
});

// The routes, end to end
test('the routes edit, delete, undo and keep the filter', async (t) => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const app = createApp(store).listen(0);
  t.after(() => app.close());
  const base = `http://127.0.0.1:${app.address().port}`;
  const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });

  let res = await post('/tasks/1/edit?owner=Dana', { title: 'b', owner: 'Lee', priority: '4', due: '2027-02-01' });
  assert.strictEqual(res.status, 303);
  assert.strictEqual(res.headers.get('location'), '/?owner=Dana');
  assert.deepStrictEqual({ ...store.get(1) }, { id: 1, title: 'b', owner: 'Lee', priority: 4, due: '2027-02-01', done: false });
  assert.strictEqual((await post('/tasks/1/edit', { title: '' })).status, 400);

  res = await post('/tasks/1/delete');
  assert.strictEqual(res.headers.get('location'), '/?deleted=1');
  assert.match(await (await fetch(`${base}/?deleted=1`)).text(), /Deleted “b”/);
  assert.strictEqual(store.list().length, 0);
  await post('/tasks/1/restore');
  assert.strictEqual(store.list().length, 1);
  assert.strictEqual((await post('/tasks/1/restore')).status, 404);
});
