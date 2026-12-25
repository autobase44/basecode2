const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, summary, filterTasks, isOverdue } = require('../lib/tasks');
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

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(2);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
  assert.match(renderPage(store.list()), /2 of 3 done, 1 open/);
});

test('a task can have a due date, and only open past-due tasks are overdue', () => {
  const store = createStore([
    { title: 'late', due: '2026-01-01' }, { title: 'late but done', due: '2026-01-01', done: true },
    { title: 'today', due: '2026-06-01' }, { title: 'no date' },
  ]);
  const today = '2026-06-01';
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, today))), ['late']);
  assert.throws(() => store.add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
  const html = renderPage(store.list(), { today });
  assert.match(html, /<li class="overdue" data-task-id="1">[\s\S]*?value="2026-01-01"[\s\S]*?Overdue/);
  assert.strictEqual((html.match(/class="badge"/g) || []).length, 1);
});

test('a task title, owner and priority can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual(store.list()[0], { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Omar' }]);
  store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { undo: store.deletedTask(2) }), /action="\/tasks\/2\/restore"[^>]*>\s*Deleted “drop”/);
  assert.strictEqual(store.restore(2).owner, 'Omar');
  assert.deepStrictEqual(titles(store.list()), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
});

test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the' })).length, 3);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(filterTasks(tasks, { q: 'price', owner: 'Omar' }), []);
  assert.match(renderPage(tasks, { q: 'price', owner: 'Omar' }), /No tasks match/);
});

test('the digest lists the open tasks of priority 4 and 5', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'water plants', priority: 2 }, { title: 'call back', priority: 4 },
  ]);
  assert.strictEqual(digest(store.list()), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-05-01' }, { title: 'water plants', priority: 2, due: '2026-05-30' },
    { title: 'call back', priority: 4 }, { title: 'old and done', due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-06-01'),
    'Overdue:\n- pay rent (Dana, due 2026-05-01)\n- water plants (due 2026-05-30)\n\nNeeds attention:\n- call back');
});
