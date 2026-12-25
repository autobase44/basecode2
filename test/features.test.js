const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, summary } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');

const NOW = '2026-03-10';
const titles = (tasks) => tasks.map((task) => task.title);

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
});

test('an open task is overdue only after its due date', () => {
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, NOW), true);
  assert.strictEqual(isOverdue({ due: NOW, done: false }, NOW), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, NOW), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, NOW), false);
});

test('a due date must be a real date', () => {
  for (const due of ['soon', '2026-02-30', '2026-13-01']) {
    assert.throws(() => createStore().add({ title: 'a', due }), /real date/);
  }
});

test('the page shows due dates and marks overdue tasks', () => {
  const page = renderPage(createStore([{ title: 'late', due: '2000-01-01' }, { title: 'later', due: '2999-01-01' }]).list());
  assert.match(page, /class="late"/);
  assert.match(page, /Overdue: 2000-01-01/);
  assert.match(page, /Due 2999-01-01/);
});

test('updating a task changes its fields and keeps the rest', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', due: NOW, done: true }]);
  store.update(1, { title: ' b ', owner: 'Lee', priority: '5' });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'b', owner: 'Lee', priority: 5, due: NOW, done: true }]);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a refused update leaves the task as it was', () => {
  const store = createStore([{ title: 'a', owner: 'Dana' }]);
  const before = structuredClone(store.list());
  assert.throws(() => store.update(1, { title: ' ', owner: 'Lee' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /1 to 5/);
  assert.throws(() => store.update(1, { due: 'soon' }), /real date/);
  assert.deepStrictEqual(store.list(), before);
});

test('a deleted task can be restored once, unchanged', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 4, due: NOW, done: true }]);
  const before = structuredClone(store.list());
  store.remove(1);
  assert.deepStrictEqual(store.list(), []);
  assert.strictEqual(store.remove(1), null);
  store.restore(1);
  assert.deepStrictEqual(store.list(), before);
  assert.strictEqual(store.restore(1), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay tax', owner: 'Omar' }, { title: 'Call bank', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PAY' })), ['Pay rent', 'Pay tax']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call bank']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay', owner: 'Dana' })), ['Pay rent']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the page escapes what people type', () => {
  const page = renderPage(createStore([{ title: '<b>"x"', owner: '<i>' }]).list(), { q: '<b>"', editId: 1 });
  assert.doesNotMatch(page, /<b>|<i>/);
});

test('the digest lists overdue tasks of any priority once and skips done ones', () => {
  const store = createStore([
    { title: 'low', priority: 1, due: '2026-03-01' }, { title: 'high', owner: 'Dana', priority: 4, due: '2026-03-09' },
    { title: 'done', priority: 5, due: '2026-03-01', done: true }, { title: 'today', priority: 2, due: NOW },
  ]);
  assert.strictEqual(digest(store.list(), NOW),
    'Needs attention:\n- high (Dana), overdue since 2026-03-09\n- low, overdue since 2026-03-01');
});
