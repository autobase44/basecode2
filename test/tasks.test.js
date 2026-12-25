const test = require('node:test');
const assert = require('node:assert');
const { createStore, isOverdue, sortTasks } = require('../lib/tasks');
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

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('inside a priority the soonest due comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2026-02-01' },
    { title: 'soon', priority: 3, due: '2026-01-09' }, { title: 'low but soonest', priority: 1, due: '2026-01-01' },
    { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'soon', 'later', 'undated', 'low but soonest']);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date', due: '' }).due, '');
  assert.strictEqual(store.add({ title: 'leap day', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2026-02-30', '2026-13-01', 'tomorrow']) {
    assert.throws(() => store.add({ title: 'bad date', due }), /Due date must be a real date/);
  }
  assert.strictEqual(store.list().length, 2);
});

test('only an open task past its due date is overdue', () => {
  const day = '2026-01-10';
  assert.strictEqual(isOverdue({ due: '2026-01-09', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2026-01-10', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2026-01-09', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('the page shows due dates and marks the overdue ones', () => {
  const store = createStore([{ title: 'late', due: '2026-01-09' }, { title: 'today', due: '2026-01-10' }, { title: 'undated' }]);
  const page = renderPage(store.list(), '2026-01-10');
  assert.match(page, /class="due overdue" datetime="2026-01-09">Overdue: 9 Jan 2026</);
  assert.match(page, /class="due" datetime="2026-01-10">Due 10 Jan 2026</);
  assert.strictEqual(page.match(/<time/g).length, 2);
});
