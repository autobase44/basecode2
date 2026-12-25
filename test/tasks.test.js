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

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('inside a priority the task due soonest comes first and undated tasks come last', () => {
  const store = createStore([
    { title: 'no date', priority: 3 }, { title: 'later', priority: 3, due: '2026-03-10' },
    { title: 'sooner', priority: 3, due: '2026-03-01' }, { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'no date']);
});

test('an open task due before today is overdue, a done or undated one is not', () => {
  const day = '2026-03-05';
  assert.strictEqual(isOverdue({ due: '2026-03-04', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-03-05', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-03-04', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('a due date must be a real YYYY-MM-DD date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '2026-02-30' }), /Due date/);
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /Due date/);
  assert.strictEqual(createStore().add({ title: 'x', due: '2026-02-28' }).due, '2026-02-28');
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-03-01' }, { title: 'fine', due: '2026-03-20' }]);
  const html = renderPage(store.list(), '2026-03-05');
  assert.match(html, /class="overdue-row"[\s\S]*Overdue · 2026-03-01/);
  assert.match(html, /Due 2026-03-20/);
});
