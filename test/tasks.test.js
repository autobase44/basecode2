const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-06-15';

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
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list(), { today: TODAY }), /1 of 3 done, 2 open/);
});

// 2. Due dates
test('a task keeps its due date and rejects a malformed one', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a', due: '2026-07-01' }).due, '2026-07-01');
  assert.strictEqual(store.add({ title: 'b' }).due, '');
  assert.throws(() => store.add({ title: 'c', due: 'next week' }), /YYYY-MM-DD/);
});

test('only open tasks due before today are overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-06-14', done: false }, TODAY), true);
  assert.strictEqual(isOverdue({ due: TODAY, done: false }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '2026-06-14', done: true }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, TODAY), false);
});

test('the page shows the due date and marks overdue rows', () => {
  const store = createStore([{ title: 'late', due: '2026-06-01' }, { title: 'later', due: '2026-07-01' }]);
  const html = renderPage(store.list(), { today: TODAY });
  assert.match(html, /value="2026-06-01"/);
  assert.match(html, /value="2026-07-01"/);
  assert.match(html, /<li class=" overdue" data-id="1">/);
  assert.match(html, /<li class="" data-id="2">/);
  assert.strictEqual(html.match(/class="badge">Overdue/g).length, 1);
});

// 3. Editing
test('a task can be edited and keeps its other fields', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-07-01' }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-07-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  assert.strictEqual(store.remove(1).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.match(renderPage(store.list(), { deleted: store.deleted(1), today: TODAY }), /Deleted “a”\. <button>Undo/);
  store.restore(1);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(42), null);
});

// 5. Search and owner filter
test('search and owner filter work together', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' }, { title: 'Order chairs', owner: '' },
  ]);
  const tasks = store.list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), ['Renew the domain', 'Update the price list', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
  const html = renderPage(tasks, { q: 'price', owner: 'Dana', today: TODAY });
  assert.match(html, /Update the price list/);
  assert.doesNotMatch(html, /Renew the domain/);
  assert.match(html, /action="\/tasks\/2\/toggle\?q=price&owner=Dana"/);
});

// 6. Digest overdue
test('the digest lists overdue tasks first and only once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-06-10' },
    { title: 'water plants', priority: 2, due: '2026-06-01' },
    { title: 'call back', priority: 4, due: '2026-06-20' },
    { title: 'old and done', priority: 5, due: '2026-06-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana), due 2026-06-10\n- water plants, due 2026-06-01\n\nNeeds attention:\n- call back');
});
