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

test('a due date is kept on the task and optional', () => {
  const store = createStore([{ title: 'ship it', due: '2026-12-20' }, { title: 'someday' }]);
  assert.strictEqual(store.list()[0].due, '2026-12-20');
  assert.strictEqual(store.list()[1].due, null);
  assert.throws(() => createStore().add({ title: 'bad', due: '2026-02-31' }), /real date/);
  assert.throws(() => createStore().add({ title: 'bad', due: 'next week' }), /YYYY-MM-DD/);
});

test('inside a priority the soonest due comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'no date', priority: 3 },
    { title: 'later', priority: 3, due: '2026-12-30' },
    { title: 'sooner', priority: 3, due: '2026-12-24' },
    { title: 'lower priority', priority: 2, due: '2026-12-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['sooner', 'later', 'no date', 'lower priority']);
});

test('an open task is overdue once its due day has passed', () => {
  const [overdue, today, later, done] = createStore([
    { title: 'late', due: '2026-12-24' },
    { title: 'today', due: '2026-12-25' },
    { title: 'later', due: '2026-12-26' },
    { title: 'finished', due: '2026-12-01', done: true },
  ]).list();
  assert.strictEqual(isOverdue(overdue, '2026-12-25'), true);
  assert.strictEqual(isOverdue(today, '2026-12-25'), false);
  assert.strictEqual(isOverdue(later, '2026-12-25'), false);
  assert.strictEqual(isOverdue(done, '2026-12-25'), false);
});

test('the page shows due dates and marks overdue tasks', () => {
  const page = renderPage(createStore([
    { title: 'late', priority: 3, due: '2026-12-20' },
    { title: 'soon', priority: 3, due: '2026-12-28' },
  ]).list(), '2026-12-25');
  assert.match(page, /Overdue · 20 Dec 2026/);
  assert.match(page, /class="overdue"/);
  assert.match(page, /Due 28 Dec 2026/);
  assert.match(page, /<input type="date" name="due"/);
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
