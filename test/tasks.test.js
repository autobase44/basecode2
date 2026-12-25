const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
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

const { summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

// 1. Done count
test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), '2026-01-01'), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open</);
});

// 2. Due dates and overdue
test('a task is overdue when it is open and its due date has passed', () => {
  const now = '2026-06-10';
  const [past, todayTask, future, none, done] = createStore([
    { title: 'past', due: '2026-06-09' }, { title: 'today', due: '2026-06-10' }, { title: 'future', due: '2026-06-11' },
    { title: 'none' }, { title: 'done', due: '2026-01-01', done: true },
  ]).list();
  assert.deepStrictEqual([past, todayTask, future, none, done].map((task) => isOverdue(task, now)), [true, false, false, false, false]);
  assert.strictEqual(summary([past, todayTask, future, none, done], now).overdue, 1);
});

test('due dates must be real YYYY-MM-DD dates and can be left empty', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'x' }).due, '');
  assert.strictEqual(store.add({ title: 'y', due: '2026-02-28' }).due, '2026-02-28');
  assert.throws(() => store.add({ title: 'z', due: '2026-02-30' }), /Due date/);
  assert.throws(() => store.add({ title: 'z', due: 'tomorrow' }), /Due date/);
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-06-01' }, { title: 'later', due: '2026-07-01' }]);
  const html = renderPage(store.list(), { now: '2026-06-10' });
  assert.match(html, /<li class="overdue" data-task-id="1">[\s\S]*value="2026-06-01"[\s\S]*Overdue/);
  assert.match(html, /<li class="" data-task-id="2">[\s\S]*value="2026-07-01"/);
  assert.strictEqual(html.match(/class="badge"/g).length, 1);
  assert.match(html, /1 overdue/);
});

// 3. Editing
test('a task can be edited and a bad edit changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2026-03-01' });
  assert.deepStrictEqual(store.list()[0], { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-03-01', done: false });
  assert.throws(() => store.update(1, { title: 'again', owner: 'Omar', priority: 9 }), /Priority/);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar', priority: 3 }), /needs a title/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x', priority: 3 }), null);
});

// 4. Delete and undo
test('a deleted task can be restored with the same id and data', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Lee', priority: 4 }]);
  const removed = store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.deleted(2), removed);
  store.restore(2);
  assert.deepStrictEqual(store.list().find((task) => task.id === 2), { id: 2, title: 'drop', owner: 'Lee', priority: 4, due: '', done: false });
  assert.strictEqual(store.deleted(2), null);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

// 5. Search and owner filter
test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay supplier', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' }, { title: 'Pay tax' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay supplier', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call bank']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PAY', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'omar' })), ['Pay supplier']);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
  const html = renderPage(tasks, { filters: { q: 'pay', owner: 'Dana' } });
  assert.match(html, /Showing 1 of 4/);
  assert.doesNotMatch(html, /Pay supplier/);
});

// 6. Digest
test('the digest lists overdue tasks first, with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-06-01' }, { title: 'water plants', priority: 2, due: '2026-06-05' },
    { title: 'call back', priority: 4 }, { title: 'old', priority: 5, due: '2026-01-01', done: true }, { title: 'soon', priority: 2, due: '2026-06-20' },
  ]);
  assert.strictEqual(digest(store.list(), '2026-06-10'),
    'Overdue:\n- pay rent (Dana), due 2026-06-01\n- water plants, due 2026-06-05\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'late', priority: 1, due: '2026-06-01' }]).list(), '2026-06-10'),
    'Overdue:\n- late, due 2026-06-01');
  assert.strictEqual(digest(createStore([{ title: 'calm', priority: 2 }]).list(), '2026-06-10'), 'Nothing urgent today.');
});
