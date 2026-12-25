const test = require('node:test');
const assert = require('node:assert');
const { createStore, isOverdue, sortTasks } = require('../lib/tasks');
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

test('inside a priority the soonest due comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2026-03-10' },
    { title: 'sooner', priority: 3, due: '2026-03-02' }, { title: 'low but soonest', priority: 1, due: '2026-01-01' },
    { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated', 'low but soonest']);
});

test('only an open task due before today is overdue', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, today), true);
  assert.strictEqual(isOverdue({ due: '2026-03-10', done: false }, today), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, today), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, today), false);
});

test('a due date is optional but must be a real date', () => {
  assert.strictEqual(createStore().add({ title: 'any day', due: '' }).due, '');
  for (const due of ['tomorrow', '2026-02-30', '2026-13-01']) {
    assert.throws(() => createStore().add({ title: 'bad', due }), /Due date must be a real date/);
  }
});

test('the page shows due dates and marks overdue tasks', () => {
  const overdue = renderPage(createStore([{ title: 'late', due: '2020-01-05' }]).list());
  assert.match(overdue, /<li class="overdue">/);
  assert.match(overdue, /Overdue: <time datetime="2020-01-05">Jan 5, 2020<\/time>/);
  const done = renderPage(createStore([{ title: 'late', due: '2020-01-05', done: true }]).list());
  assert.match(done, /<li class="done">/);
  assert.match(done, /Due <time datetime="2020-01-05">/);
});
