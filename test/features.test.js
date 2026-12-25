const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, summary, today } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const DAY = '2026-03-10';
const titles = (tasks) => tasks.map((task) => task.title);

test('the summary counts only done tasks as done', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

test('today is the local calendar date', () => {
  assert.strictEqual(today(new Date(2026, 2, 5, 23, 59)), '2026-03-05');
});

test('only open tasks past their due date are overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: false }, DAY), true);
  assert.strictEqual(isOverdue({ due: DAY, done: false }, DAY), false);
  assert.strictEqual(isOverdue({ due: '2026-03-09', done: true }, DAY), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, DAY), false);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'a', due: '2026-02-30' }), /real date/);
  assert.throws(() => createStore().add({ title: 'a', due: 'soon' }), /real date/);
});

test('the page shows due dates and marks overdue tasks', () => {
  const late = renderPage(createStore([{ title: 'a', due: '2026-03-09' }]).list(), { day: DAY });
  assert.match(late, /<li class="overdue">/);
  assert.match(late, /Overdue: <time>2026-03-09/);
  const onTime = renderPage(createStore([{ title: 'a', due: DAY }]).list(), { day: DAY });
  assert.doesNotMatch(onTime, /<li class="overdue">/);
  assert.match(onTime, /Due <time>2026-03-10/);
});

test('editing changes the fields and keeps the rest', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', done: true }]);
  store.update(1, { title: ' new ', owner: 'Omar', priority: '5', due: DAY });
  assert.deepStrictEqual(store.list(), [{ id: 1, title: 'new', owner: 'Omar', priority: 5, due: DAY, done: true }]);
  assert.strictEqual(store.update(9, { title: 'x' }), null);
});

test('a refused edit leaves the task as it was', () => {
  const store = createStore([{ title: 'old', owner: 'Dana' }]);
  assert.throws(() => store.update(1, { title: ' ', owner: 'Omar' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: '9' }), /Priority/);
  assert.deepStrictEqual([store.list()[0].title, store.list()[0].owner], ['old', 'Dana']);
});

test('a deleted task can be brought back unchanged, once', () => {
  const store = createStore([{ title: 'a', owner: 'Dana', priority: 5, due: DAY, done: true }, { title: 'b' }]);
  const before = { ...store.list()[0] };
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.deepStrictEqual(store.restore(1), before);
  assert.strictEqual(store.list().length, 2);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(9), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay supplier', owner: 'Omar' }, { title: 'Call back', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: ' PAY ', owner: 'Dana' })), ['Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay rent', 'Pay supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay rent', 'Call back']);
  assert.strictEqual(filterTasks(tasks).length, 3);
});

test('the page escapes what people type', () => {
  const html = renderPage(createStore([{ title: '<b>"x"', owner: '<i>' }]).list(), { q: '<b>', edit: '1' });
  assert.doesNotMatch(html, /<b>|<i>/);
});

test('the digest adds overdue tasks of any priority and lists each task once', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-03-01' },
    { title: 'water plants', priority: 1, due: '2026-03-09' },
    { title: 'due today', priority: 2, due: DAY },
    { title: 'finished', priority: 2, due: '2026-03-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), DAY),
    'Needs attention:\n- pay rent (Dana) - overdue, was due 2026-03-01\n- water plants - overdue, was due 2026-03-09');
});
