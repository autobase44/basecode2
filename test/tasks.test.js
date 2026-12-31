const test = require('node:test');
const assert = require('node:assert');
const { createStore, isOverdue, sortTasks, today } = require('../lib/tasks');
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

test('inside a priority the soonest due comes first and undated tasks go last', () => {
  const store = createStore([
    { title: 'undated', priority: 3 }, { title: 'later', priority: 3, due: '2030-02-01' },
    { title: 'sooner', priority: 3, due: '2030-01-31' }, { title: 'low but sooner', priority: 2, due: '2020-01-01' },
    { title: 'urgent undated', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated', 'low but sooner']);
});

test('a due date is optional but must be a real date', () => {
  assert.strictEqual(createStore().add({ title: 'no date' }).due, '');
  assert.strictEqual(createStore().add({ title: 'leap day', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['tomorrow', '2030-02-30', '2030-13-01', '2030-1-1']) {
    assert.throws(() => createStore().add({ title: 'bad date', due }), /due date must be a real date/);
  }
});

test('only an open task due before today is overdue', () => {
  const day = today(new Date(2030, 0, 5));
  assert.strictEqual(day, '2030-01-05');
  assert.strictEqual(isOverdue({ due: '2030-01-04', done: false }, day), true);
  assert.strictEqual(isOverdue({ due: '2030-01-05', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2030-01-06', done: false }, day), false);
  assert.strictEqual(isOverdue({ due: '2030-01-04', done: true }, day), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, day), false);
});

test('the page shows due dates and marks only the overdue ones', () => {
  const page = (task) => renderPage(createStore([{ title: 'task', ...task }]).list());
  assert.match(page({ due: '2020-01-31' }), /class="due overdue">Overdue <time datetime="2020-01-31">31 Jan 2020</);
  assert.match(page({ due: '2020-01-31', done: true }), /class="due">Due <time/);
  assert.match(page({ due: today() }), /class="due">Due <time/);
  assert.doesNotMatch(page({}), /<time/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});
