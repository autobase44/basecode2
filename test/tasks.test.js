const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, isOverdue, filterTasks, ownerSummary } = require('../lib/tasks');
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

test('the summary counts done and open tasks separately', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

test('sorting by due date puts the earliest first, then tasks without a date, then done tasks', () => {
  const store = createStore([
    { title: 'no date', priority: 5 }, { title: 'later', due: '2027-02-01' }, { title: 'sooner', due: '2027-01-15' },
    { title: 'same day, urgent', priority: 5, due: '2027-02-01' }, { title: 'done', due: '2027-01-01', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'due')), ['sooner', 'same day, urgent', 'later', 'no date', 'done']);
});

test('sorting by owner ignores case, then goes by priority, with unowned tasks after', () => {
  const store = createStore([
    { title: 'nobody', priority: 5 }, { title: 'omar', owner: 'Omar' }, { title: 'dana low', owner: 'dana', priority: 1 },
    { title: 'dana high', owner: 'Dana', priority: 4 }, { title: 'done', owner: 'Ada', done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list(), 'owner')), ['dana high', 'dana low', 'omar', 'nobody', 'done']);
});

test('a due date is optional but must be a real date', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'a' }).due, '');
  assert.strictEqual(store.add({ title: 'b', due: '2028-02-29' }).due, '2028-02-29');
  for (const due of ['2027-02-30', '2027-13-01', 'tomorrow']) assert.throws(() => store.add({ title: 'c', due }), /real date/);
});

const DAY = '2027-01-15';
const teamTasks = () => createStore([
  { title: 'nobody', due: '2027-01-01' }, { title: 'late', owner: 'Dana', due: '2027-01-14' },
  { title: 'today', owner: 'dana ', due: DAY }, { title: 'finished late', owner: 'Dana', due: '2027-01-01', done: true },
  { title: 'someday', owner: 'Ada' }, { title: 'named none', owner: 'none' },
]).list();

test('only open tasks due before today are overdue', () => {
  assert.deepStrictEqual(titles(teamTasks().filter((task) => isOverdue(task, DAY))), ['nobody', 'late']);
});

test('the owner summary counts open, done and overdue tasks, with no owner last', () => {
  const rows = ownerSummary(teamTasks(), DAY).map(({ name, open, done, overdue }) => [name, open, done, overdue]);
  assert.deepStrictEqual(rows, [['Ada', 1, 0, 0], ['Dana', 2, 1, 1], ['none', 1, 0, 0], ['No owner', 1, 0, 1]]);
});

test('no owner stays last when every other task is done', () => {
  const tasks = createStore([{ title: 'a' }, { title: 'b', owner: 'Lee', done: true }]).list();
  assert.deepStrictEqual(ownerSummary(tasks, DAY).map(({ name }) => name), ['Lee', 'No owner']);
});

test('the owner and status filters combine', () => {
  const pick = (filters) => titles(filterTasks(teamTasks(), filters, DAY));
  assert.strictEqual(pick({}).length, 6);
  assert.deepStrictEqual(pick({ owner: 'owner:dana' }), ['late', 'today', 'finished late']);
  assert.deepStrictEqual(pick({ owner: 'none' }), ['nobody']);
  assert.deepStrictEqual(pick({ owner: 'owner:none' }), ['named none']);
  assert.deepStrictEqual(pick({ status: 'done' }), ['finished late']);
  assert.deepStrictEqual(pick({ owner: 'owner:dana', status: 'open' }), ['late', 'today']);
  assert.deepStrictEqual(pick({ owner: 'owner:dana', status: 'overdue' }), ['late']);
});
