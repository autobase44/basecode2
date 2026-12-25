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

test('inside one priority the soonest due date comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 },
    { title: 'later', priority: 3, due: '2026-03-10' },
    { title: 'sooner', priority: 3, due: '2026-01-05' },
    { title: 'urgent', priority: 5, due: '2026-12-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'sooner', 'later', 'undated']);
});

test('a due date must be a real calendar day', () => {
  assert.throws(() => createStore().add({ title: 'bad', due: '2026-02-31' }), /real date/);
  assert.throws(() => createStore().add({ title: 'bad', due: 'soon' }), /real date/);
  assert.strictEqual(createStore().add({ title: 'none' }).due, null);
});

test('overdue means a past due date on an open task', () => {
  const today = '2026-06-15';
  assert.strictEqual(isOverdue({ due: '2026-06-14' }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-06-15' }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-06-16' }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-06-14', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: null }, today), false);
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([
    { title: 'pay rent', priority: 5, due: '2020-01-02' },
    { title: 'no deadline', priority: 3 },
  ]);
  const html = renderPage(store.list());
  assert.match(html, /Overdue · Jan 2, 2020/);
  assert.match(html, /<li class="overdue">/);
  assert.match(html, /No due date/);
  assert.match(html, /name="due" type="date"/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
