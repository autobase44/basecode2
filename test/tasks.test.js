const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks } = require('../lib/tasks');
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
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list(), { on: TODAY }), /1 of 3 done, 2 open/);
});

// 2. Due dates
test('a task keeps its due date and is overdue only when open and past due', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'later', due: '2026-12-30' },
    { title: 'late but done', due: '2026-12-20', done: true }, { title: 'no date' }, { title: 'today', due: TODAY },
  ]);
  const overdue = store.list().filter((task) => isOverdue(task, TODAY));
  assert.deepStrictEqual(titles(overdue), ['late']);
  assert.throws(() => store.add({ title: 'x', due: 'soon' }), /YYYY-MM-DD/);
  const html = renderPage(store.list(), { on: TODAY });
  assert.match(html, /class=" overdue" data-id="1"/);
  assert.match(html, /Overdue · 2026-12-20/);
  assert.match(html, /Due 2026-12-30/);
});

// 3. Editing
test('a task can be edited and invalid edits are refused', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with its id', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.getDeleted(1).title, 'a');
  store.restore(1);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.match(renderPage(store.list(), { deleted: { id: 2, title: 'b' } }), /Deleted “b”[\s\S]*\/tasks\/2\/restore/);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Check prices', owner: 'Omar' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'price' })), ['Update the price list', 'Check prices']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.match(renderPage(store.list(), { q: 'zzz' }), /No tasks match/);
});

// 6. Digest
test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-01' }, { title: 'call back', priority: 4 },
    { title: 'water plants', priority: 1, due: '2026-12-24' }, { title: 'filed', priority: 1, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana), due 2026-12-01\n- water plants, due 2026-12-24\nNeeds attention:\n- call back');
});
