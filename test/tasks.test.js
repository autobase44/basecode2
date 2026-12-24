const test = require('node:test');
const assert = require('node:assert');
const { createStore, isOverdue, sortTasks, todayISO } = require('../lib/tasks');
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

test('a due date must look like a date', () => {
  assert.throws(() => createStore().add({ title: 'call', due: 'next tuesday' }), /Due date/);
});

test('inside one priority the soonest due date comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'no date', priority: 4 },
    { title: 'later', priority: 4, due: '2026-03-10' },
    { title: 'sooner', priority: 4, due: '2026-01-05' },
    { title: 'more urgent', priority: 5, due: '2026-12-31' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['more urgent', 'sooner', 'later', 'no date']);
});

test('a past due date on an open task is overdue', () => {
  const store = createStore([
    { title: 'late', due: '2026-01-05' },
    { title: 'today', due: '2026-01-10' },
    { title: 'done', due: '2026-01-05', done: true },
    { title: 'undated' },
  ]);
  const [late, today, done, undated] = store.list();
  assert.strictEqual(isOverdue(late, '2026-01-10'), true);
  assert.strictEqual(isOverdue(today, '2026-01-10'), false);
  assert.strictEqual(isOverdue(done, '2026-01-10'), false);
  assert.strictEqual(isOverdue(undated, '2026-01-10'), false);
});

test('the page shows due dates and marks overdue tasks', () => {
  const store = createStore([
    { title: 'pay rent', due: '2026-01-05' },
    { title: 'book room', due: '2026-01-20' },
  ]);
  const html = renderPage(store.list(), { today: '2026-01-10' });
  assert.match(html, /Overdue · 5 Jan 2026/);
  assert.match(html, /class="due">20 Jan 2026/);
  assert.strictEqual(todayISO(new Date('2026-01-10T12:00:00')), '2026-01-10');
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
