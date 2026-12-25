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

test('inside a priority the soonest due task comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2026-02-10' },
    { title: 'sooner', priority: 3, due: '2026-01-31' }, { title: 'urgent', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'sooner', 'later', 'undated']);
});

test('only an open task due before today is overdue', () => {
  const now = '2026-01-31';
  assert.strictEqual(isOverdue({ due: '2026-01-30', done: false }, now), true);
  assert.strictEqual(isOverdue({ due: '2026-01-31', done: false }, now), false);
  assert.strictEqual(isOverdue({ due: '2026-01-30', done: true }, now), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, now), false);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'undated' }).due, '');
  assert.throws(() => store.add({ title: 'bad', due: '2026-02-30' }), /real date/);
  assert.throws(() => store.add({ title: 'bad', due: 'soon' }), /real date/);
});

test('the page shows due dates and marks overdue tasks', () => {
  const page = renderPage(createStore([{ title: 'late', due: '2020-01-31' }, { title: 'ahead', due: '2999-01-31' }]).list());
  assert.match(page, /class="due overdue">Overdue: <time datetime="2020-01-31">31 Jan 2020</);
  assert.match(page, /class="due">Due <time datetime="2999-01-31">31 Jan 2999</);
});
