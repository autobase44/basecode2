const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, sortTasks, summary, toDateString } = require('../lib/tasks');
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

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('a task is overdue only when it is open and its due date has passed', () => {
  const today = '2026-03-10';
  assert.strictEqual(isOverdue({ done: false, dueDate: '2026-03-09' }, today), true);
  assert.strictEqual(isOverdue({ done: false, dueDate: '2026-03-10' }, today), false);
  assert.strictEqual(isOverdue({ done: true, dueDate: '2026-03-09' }, today), false);
  assert.strictEqual(isOverdue({ done: false, dueDate: '' }, today), false);
  assert.strictEqual(toDateString(new Date(2026, 2, 9, 23, 59)), '2026-03-09');
});

test('a due date must be a real date', () => {
  for (const dueDate of ['tomorrow', '2026-02-30', '2026-13-01']) {
    assert.throws(() => createStore().add({ title: 'a', dueDate }), /real date/);
  }
});

test('an edit changes the given fields, and a bad one changes nothing', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, dueDate: '2026-03-10', done: true }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: '5' });
  const expected = { id: 1, title: 'new', owner: 'Lee', priority: 5, dueDate: '2026-03-10', done: true };
  assert.deepStrictEqual(store.list(), [expected]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /1 to 5/);
  assert.deepStrictEqual(store.list(), [expected]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored once, with everything it had', () => {
  const store = createStore([{ title: 'keep' }, { title: 'gone', owner: 'Lee', priority: 4, dueDate: '2026-03-10', done: true }]);
  const before = { ...store.list()[1] };
  store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.remove(2), null);
  assert.deepStrictEqual(store.restore(2), before);
  assert.deepStrictEqual(titles(store.list()), ['keep', 'gone']);
  assert.strictEqual(store.restore(2), null);
});

test('the search and the owner filter both apply', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay taxes', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay taxes']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the digest lists overdue tasks of any priority first, oldest first, and each task once', () => {
  const store = createStore([
    { title: 'late and urgent', priority: 5, dueDate: '2026-03-09' },
    { title: 'later', owner: 'Lee', priority: 1, dueDate: '2026-03-01' },
    { title: 'due today', priority: 4, dueDate: '2026-03-10' },
    { title: 'finished', priority: 5, dueDate: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-03-10'),
    'Overdue:\n- later (Lee), due 2026-03-01\n- late and urgent, due 2026-03-09\n\nNeeds attention:\n- due today');
});
