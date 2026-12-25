const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks } = require('../lib/tasks');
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

const { summary, filterTasks, isOverdue } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

test('a task can have a due date and is overdue once it has passed', () => {
  const store = createStore([
    { title: 'late', due: '2026-01-01' }, { title: 'soon', due: '2026-01-10' },
    { title: 'late but done', due: '2026-01-01', done: true }, { title: 'no date' },
  ]);
  const [late, soon, lateDone, noDate] = store.list();
  assert.strictEqual(late.due, '2026-01-01');
  assert.deepStrictEqual([late, soon, lateDone, noDate].map((task) => isOverdue(task, '2026-01-05')), [true, false, false, false]);
  assert.throws(() => store.add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
  const html = renderPage(store.list(), { today: '2026-01-05' });
  assert.match(html, /<li class="overdue" data-task-id="1">[\s\S]*?Overdue · 2026-01-01/);
  assert.match(html, /<li class="" data-task-id="2">[\s\S]*?Due 2026-01-10/);
});

test('a task title, owner and priority can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ ...task }, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
  assert.match(renderPage(store.list()), /action="\/tasks\/1\/edit"[\s\S]*?value="new"/);
});

test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { deleted: store.deletedTask(2) }), /Deleted “drop”[\s\S]*?\/tasks\/2\/restore/);
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and owner filter work together', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
    { title: 'Pay rent', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'THE' })), ['Renew the domain', 'Reply to the supplier']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Dana' })), ['Renew the domain', 'Pay rent']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'the', owner: 'Dana' })), ['Renew the domain']);
  const html = renderPage(store.list(), { q: 'the', owner: 'Dana' });
  assert.match(html, /Renew the domain/);
  assert.doesNotMatch(html, /Reply to the supplier|Pay rent/);
  assert.match(html, /action="\/tasks\/1\/toggle\?q=the&owner=Dana"/);
});

test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'late', owner: 'Omar', priority: 4, due: '2026-01-01' }, { title: 'urgent', priority: 5 },
    { title: 'late low', priority: 1, due: '2026-01-02' }, { title: 'late done', due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-01-05'),
    'Overdue:\n- late (Omar), due 2026-01-01\n- late low, due 2026-01-02\n\nNeeds attention:\n- urgent');
  assert.strictEqual(digest([], '2026-01-05'), 'Nothing urgent today.');
});
