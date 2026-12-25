const test = require('node:test');
const assert = require('node:assert');
const { createStore, summary, isOverdue, filterTasks } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list(), { today: TODAY }), /1 of 3 done, 2 open/);
});

test('a task keeps its due date and an open past-due task is overdue', () => {
  const store = createStore();
  const late = store.add({ title: 'late', due: '2026-12-20' });
  const soon = store.add({ title: 'soon', due: '2026-12-30' });
  const finished = store.add({ title: 'finished', due: '2026-12-01' });
  store.toggle(finished.id);
  assert.strictEqual(late.due, '2026-12-20');
  assert.deepStrictEqual([late, soon, finished].map((task) => isOverdue(task, TODAY)), [true, false, false]);
  assert.strictEqual(isOverdue(store.add({ title: 'no date' }), TODAY), false);
  assert.throws(() => store.add({ title: 'bad', due: 'tomorrow' }), /Due date/);
  const html = renderPage(store.list(), { today: TODAY });
  assert.match(html, /Overdue · 2026-12-20/);
  assert.match(html, /Due 2026-12-30/);
  assert.strictEqual((html.match(/class="[^"]*is-overdue/g) || []).length, 1);
});

test('a task can be edited in place', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const [task] = store.list();
  assert.match(renderPage(store.list(), { edit: task.id }), /action="\/tasks\/1\/edit"[\s\S]*value="old"/);
  store.update(task.id, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-01-02' });
  assert.deepStrictEqual(store.list()[0], { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-01-02', done: false });
  assert.throws(() => store.update(task.id, { title: '', priority: 3 }), /needs a title/);
  assert.strictEqual(store.update(99, { title: 'x', priority: 3 }), null);
});

test('a deleted task can be restored with its id', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Omar' }]);
  const dropped = store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { undo: dropped }), /Deleted “drop”[\s\S]*action="\/tasks\/2\/restore"/);
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(store.list()).sort(), ['drop', 'keep']);
  assert.strictEqual(store.restore(2), null);
});

test('search and the owner filter work together', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' }, { title: 'Order the chairs', owner: 'Lee' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), titles(tasks));
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(filterTasks(tasks, { q: 'price', owner: 'Omar' }), []);
  assert.match(renderPage(tasks, { q: 'price', owner: 'Dana' }), /Showing 1 of 4 tasks/);
});

test('the digest lists overdue tasks with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'send invoice', owner: 'Omar', priority: 2, due: '2026-12-20' },
    { title: 'later', priority: 2, due: '2027-01-10' }, { title: 'late but done', priority: 2, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY), 'Overdue:\n- send invoice (Omar), due 2026-12-20\n\nNeeds attention:\n- pay rent (Dana)');
});
