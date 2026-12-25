const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, filterTasks, owners, isOverdue, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const NOW = '2026-12-25';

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
  assert.strictEqual(digest(store.list(), NOW), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

// 1. Done count
test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), NOW), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list(), { now: NOW }), /1 of 3 done, 2 open</);
});

// 2. Due dates and overdue
test('a task is overdue only when it is open and its due date has passed', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-24' }, { title: 'today', due: NOW }, { title: 'later', due: '2027-01-02' },
    { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, NOW))), ['late']);
  const html = renderPage(store.list(), { now: NOW });
  assert.match(html, /class="due overdue" data-testid="due">Overdue · 2026-12-24/);
  assert.match(html, /class="due" data-testid="due">Due 2027-01-02/);
  assert.match(html, /, 1 overdue</);
});

test('a due date must be a date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /Due date/);
});

// 3. Editing
test('a task can be edited and keeps its id and done state', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-01-01' });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-01-01', done: true });
  assert.throws(() => store.update(1, { title: '', priority: 3 }), /needs a title/);
  assert.strictEqual(store.update(99, { title: 'x', priority: 3 }), null);
});

// 4. Delete and undo
test('a deleted task leaves the list and undo brings it back once', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.deleted(2).title, 'drop');
  assert.match(renderPage(store.list(), { undo: store.deleted(2), now: NOW }), /Deleted “drop”\. <button>Undo<\/button>/);
  assert.strictEqual(store.restore(2).title, 'drop');
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]);
  const list = store.list();
  assert.deepStrictEqual(titles(filterTasks(list, { q: 'the' })), titles(list));
  assert.deepStrictEqual(titles(filterTasks(list, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(list, { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(list, { q: 'price', owner: 'Omar' })), []);
  assert.deepStrictEqual(owners(list), ['Dana', 'Omar']);
  const html = renderPage(list, { q: 'price', owner: 'Dana', now: NOW });
  assert.ok(html.includes('Update the price list') && !html.includes('Renew the domain'));
});

// 6. Digest overdue
test('the digest lists overdue tasks first and does not repeat them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' }, { title: 'water plants', priority: 1, due: '2026-12-24' },
    { title: 'call back', priority: 4 }, { title: 'old done', priority: 5, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), NOW),
    'Overdue:\n- pay rent (Dana), due 2026-12-20\n- water plants, due 2026-12-24\n\nNeeds attention:\n- call back');
});
