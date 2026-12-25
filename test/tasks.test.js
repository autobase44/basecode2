const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('within a priority the task due soonest comes first and undated tasks follow', () => {
  const store = createStore([
    { title: 'undated', priority: 4 }, { title: 'later', priority: 4, due: '2026-03-10' },
    { title: 'sooner', priority: 4, due: '2026-03-01' }, { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated']);
});

test('only open tasks with a past due date are overdue', () => {
  const day = '2026-03-05';
  assert.strictEqual(isOverdue({ due: '2026-03-04', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-05', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-04', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: null, done: false }, day), false);
});

test('a due date must be a real calendar date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '2026-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /real date/);
  assert.strictEqual(createStore().add({ title: 'x', due: '' }).due, null);
});

test('the page shows due dates and marks overdue rows', () => {
  const store = createStore([
    { title: 'late', due: '2026-03-01' }, { title: 'fine', due: '2026-03-09' }, { title: 'late but done', due: '2026-03-01', done: true },
  ]);
  const html = renderPage(store.list(), '2026-03-05');
  assert.match(html, /<li class="overdue">[\s\S]*?late<\/span>[\s\S]*?Overdue · 2026-03-01/);
  assert.match(html, /Due 2026-03-09/);
  assert.match(html, /<li class="done">[\s\S]*?late but done[\s\S]*?Due 2026-03-01/);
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
