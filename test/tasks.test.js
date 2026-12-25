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

test('inside a priority the soonest due date comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'no date', priority: 4 }, { title: 'later', priority: 4, due: '2027-03-01' },
    { title: 'sooner', priority: 4, due: '2027-01-10' }, { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'no date']);
});

test('a task is overdue only when it is open and its due date has passed', () => {
  const today = '2026-12-25';
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-12-25', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: null, done: false }, today), false);
});

test('the due date is optional but must be a real date', () => {
  assert.strictEqual(createStore().add({ title: 'no date', due: '' }).due, null);
  assert.strictEqual(createStore().add({ title: 'dated', due: '2027-02-28' }).due, '2027-02-28');
  assert.throws(() => createStore().add({ title: 'bad', due: '2027-02-30' }), /Due date/);
  assert.throws(() => createStore().add({ title: 'bad', due: 'tomorrow' }), /Due date/);
});

test('the page shows due dates and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-12-01' }, { title: 'fine', due: '2027-01-05' }]);
  const html = renderPage(store.list(), '2026-12-25');
  assert.match(html, /<li class="overdue">[\s\S]*?late[\s\S]*?Overdue · <time datetime="2026-12-01">/);
  assert.match(html, /<li class="">[\s\S]*?fine[\s\S]*?Due <time datetime="2027-01-05">/);
});
