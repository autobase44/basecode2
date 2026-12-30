const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, ownerSummary, sortTasks, summary } = require('../lib/tasks');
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

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('sorting by due date puts the earliest first, then tasks without a date, then done tasks', () => {
  const store = createStore([
    { title: 'no date', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'sooner', priority: 1, due: '2026-12-31' },
    { title: 'done', due: '2026-01-01', done: true }, { title: 'later but urgent', priority: 5, due: '2027-02-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'later but urgent', 'later', 'no date', 'done']);
});

test('sorting by owner is alphabetical, then tasks without an owner, then done tasks', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'blank', priority: 4, owner: '  ' }, { title: 'omar', owner: 'Omar' },
    { title: 'dana', owner: 'dana' }, { title: 'done', owner: 'Abe', done: true }, { title: 'dana urgent', owner: 'Dana', priority: 5 },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana urgent', 'dana', 'omar', 'nobody', 'blank', 'done']);
});

test('an unknown sort falls back to priority', () => {
  const store = createStore([{ title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }]);
  for (const sort of ['nope', 'toString', '', undefined]) {
    assert.deepStrictEqual(titles(sortTasks(store.list(), sort)), ['urgent', 'low']);
  }
});

const TODAY = '2027-03-10';
const mixed = () => createStore([
  { title: 'late', owner: 'Omar', due: '2027-03-09' }, { title: 'due today', owner: 'Omar', due: '2027-03-10' },
  { title: 'late but done', owner: 'Omar', due: '2027-03-01', done: true }, { title: 'undated', owner: ' dana ' },
  { title: 'late too', owner: 'Dana', due: '2026-12-31' }, { title: 'nobody', due: '2027-04-01' },
]).list();

test('only open tasks due before today are overdue', () => {
  assert.deepStrictEqual(titles(filterTasks(mixed(), { status: 'overdue' }, TODAY)), ['late', 'late too']);
});

test('tasks are filtered by status and owner together', () => {
  const show = (filters) => titles(filterTasks(mixed(), filters, TODAY));
  assert.strictEqual(show({}).length, 6);
  assert.deepStrictEqual(show({ status: 'done' }), ['late but done']);
  assert.deepStrictEqual(show({ owner: 'Dana' }), ['undated', 'late too']);
  assert.deepStrictEqual(show({ owner: 'Omar', status: 'open' }), ['late', 'due today']);
  assert.deepStrictEqual(show({ owner: '' }), ['nobody']);
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  assert.deepStrictEqual(ownerSummary(mixed(), TODAY), [
    { owner: 'dana', open: 2, done: 0, overdue: 1 },
    { owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { owner: '', open: 1, done: 0, overdue: 0 },
  ]);
});

test('a due date is optional but must be a real day', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-30', '2027-13-01', 'tomorrow', '2027-1-5']) {
    assert.throws(() => store.add({ title: 'c', due }), /real date/);
  }
});
