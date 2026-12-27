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

test('a task needs a title', () => {
  assert.throws(() => createStore().add({ title: '  ' }), /needs a title/);
});

test('inside a priority the task due soonest comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 },
    { title: 'later', priority: 3, due: '2026-03-10' },
    { title: 'sooner', priority: 3, due: '2026-02-01' },
    { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated']);
});

test('a due date must be a real calendar day, and may be left empty', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '2026-02-31' }), /Due date/);
  assert.throws(() => createStore().add({ title: 'x', due: 'next week' }), /Due date/);
  assert.strictEqual(createStore().add({ title: 'x', due: '' }).due, null);
  assert.strictEqual(createStore().add({ title: 'y', due: '2026-02-28' }).due, '2026-02-28');
});

test('an open task past its due date is marked overdue, a done one is not', () => {
  const store = createStore([
    { title: 'late', priority: 3, due: '2026-01-01' },
    { title: 'closed', priority: 3, due: '2026-01-01', done: true },
    { title: 'due today', priority: 3, due: '2026-01-02' },
  ]);
  const [late, closed] = store.list();
  assert.strictEqual(isOverdue(late, '2026-01-02'), true);
  assert.strictEqual(isOverdue(closed, '2026-01-02'), false);
  const html = renderPage(store.list(), '2026-01-02');
  assert.strictEqual(html.match(/class="[^"]*overdue/g).length, 1);
  assert.match(html, /Due 2026-01-01/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
