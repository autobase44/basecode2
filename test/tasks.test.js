const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('within a priority the soonest due date comes first and undated tasks follow', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2027-02-01' },
    { title: 'sooner', priority: 3, due: '2027-01-05' }, { title: 'urgent undated', priority: 5 },
    { title: 'done early', priority: 3, due: '2026-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated', 'done early']);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '2027-02-30' }), /valid date/);
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /valid date/);
  assert.strictEqual(createStore().add({ title: 'x', due: '' }).due, '');
});

test('only open tasks with a past due date are overdue', () => {
  const day = '2026-12-25';
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-12-25', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('the page shows due dates and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-12-20' }, { title: 'fine', due: '2026-12-30' }]);
  const html = renderPage(store.list(), '2026-12-25');
  assert.match(html, /<li class="overdue">[\s\S]*?late[\s\S]*?Overdue · Dec 20, 2026/);
  assert.match(html, /<li class="">[\s\S]*?fine[\s\S]*?Due Dec 30, 2026/);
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
