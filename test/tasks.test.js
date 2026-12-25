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

test('inside a priority the soonest due comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2026-02-01' }, { title: 'sooner', priority: 3, due: '2026-01-15' },
    { title: 'low but soonest', priority: 2, due: '2026-01-01' }, { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated', 'low but soonest']);
});

test('only an open task due before today is overdue', () => {
  const now = '2026-01-15';
  assert.strictEqual(isOverdue({ due: '2026-01-14', done: false }, now), true);
  assert.strictEqual(isOverdue({ due: '2026-01-15', done: false }, now), false);
  assert.strictEqual(isOverdue({ due: '2026-01-14', done: true }, now), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, now), false);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.throws(() => store.add({ title: 'bad', due: 'tomorrow' }), /valid date/);
  assert.throws(() => store.add({ title: 'bad', due: '2026-02-30' }), /valid date/);
});

test('the page shows due dates and marks overdue tasks', () => {
  const page = renderPage(createStore([{ title: 'late', due: '2020-03-05' }, { title: 'ahead', due: '2999-03-05' }]).list());
  assert.match(page, /<li class="overdue">[^]*Overdue: <time datetime="2020-03-05">5 Mar 2020/);
  assert.match(page, /<li class="">[^]*Due <time datetime="2999-03-05">5 Mar 2999/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
