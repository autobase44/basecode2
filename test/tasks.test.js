const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, filterTasks, summary, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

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
  assert.strictEqual(digest(store.list(), TODAY), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

// 1. Done count
test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), TODAY), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list(), { on: TODAY }), /1 of 3 done, 2 open</);
});

// 2. Due dates
test('a task is overdue only when it is open and its due date has passed', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'today', due: TODAY }, { title: 'later', due: '2027-01-05' },
    { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  const overdue = store.list().filter((task) => isOverdue(task, TODAY));
  assert.deepStrictEqual(titles(overdue), ['late']);
  assert.strictEqual(summary(store.list(), TODAY).overdue, 1);
});

test('a due date must be a YYYY-MM-DD date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
  assert.strictEqual(createStore().add({ title: 'x', due: '' }).due, '');
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-12-20' }, { title: 'later', due: '2027-01-05' }]);
  const html = renderPage(store.list(), { on: TODAY });
  assert.match(html, /<li class="overdue" data-id="1">[\s\S]*value="2026-12-20"[\s\S]*Overdue<\/span>/);
  assert.match(html, /<li class="" data-id="2">[\s\S]*value="2027-01-05"/);
  assert.match(html, /, 1 overdue</);
});

// 3. Editing
test('a task can be edited in place', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-02-01' });
  assert.deepStrictEqual(store.get(1), { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-02-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with its id', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  assert.strictEqual(store.remove(1).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.strictEqual(store.restore(1).id, 1);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(99), null);
});

test('the page offers undo for a just-deleted task', () => {
  const store = createStore([{ title: 'a' }]);
  const html = renderPage(store.list(), { deleted: store.remove(1), on: TODAY });
  assert.match(html, /Deleted “a”[\s\S]*action="\/tasks\/1\/restore"[\s\S]*Undo/);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'the' })), ['Renew the domain', 'Update the price list', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'price', owner: 'Omar' })), []);
  const html = renderPage(store.list(), { q: 'price', owner: 'Dana', on: TODAY });
  assert.match(html, /Showing 1 of 3/);
  assert.doesNotMatch(html, /Renew the domain/);
  assert.match(html, /<option value="Dana" selected>/);
});

// 6. Digest
test('the digest lists overdue tasks first', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'file taxes', owner: 'Omar', priority: 2, due: '2026-12-20' },
    { title: 'send invoice', priority: 4, due: '2026-12-24' }, { title: 'old', due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- send invoice (due 2026-12-24)\n- file taxes (Omar, due 2026-12-20)\n\nNeeds attention:\n- pay rent (Dana)');
  assert.strictEqual(digest(createStore([{ title: 'later', due: '2027-01-01' }]).list(), TODAY), 'Nothing urgent today.');
});
