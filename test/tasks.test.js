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

const { summary, isOverdue, filterTasks } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a', done: true }, { title: 'b' }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

test('a task can have a due date and is overdue once it has passed while open', () => {
  const store = createStore([{ title: 'late', due: '2026-01-01' }, { title: 'soon', due: '2026-02-01' }, { title: 'none' }]);
  const [late, soon, none] = store.list();
  assert.strictEqual(late.due, '2026-01-01');
  assert.strictEqual(isOverdue(late, '2026-01-15'), true);
  assert.strictEqual(isOverdue(soon, '2026-01-15'), false);
  assert.strictEqual(isOverdue(none, '2026-01-15'), false);
  store.toggle(late.id);
  assert.strictEqual(isOverdue(late, '2026-01-15'), false, 'a done task is never overdue');
  assert.throws(() => store.add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
  store.toggle(late.id);
  const html = renderPage(store.list(), { on: '2026-01-15' });
  assert.match(html, /<li class="overdue" data-id="1">[\s\S]*?Overdue · 2026-01-01/);
  assert.match(html, /Due 2026-02-01/);
});

test('a task title, owner and priority can be edited, keeping the rules', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ title: task.title, owner: task.owner, priority: task.priority }, { title: 'new', owner: 'Lee', priority: 5 });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.list()[0].title, 'new', 'a rejected edit changes nothing');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'keep' }, { title: 'gone' }]);
  assert.strictEqual(store.remove(2).title, 'gone');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { deleted: store.deleted(2) }), /Deleted “gone”[\s\S]*Undo/);
  assert.strictEqual(store.restore(2).title, 'gone');
  assert.deepStrictEqual(titles(store.list()), ['keep', 'gone']);
  assert.strictEqual(store.restore(2), null, 'a task is restored only once');
});

test('search and owner filter narrow the list together', () => {
  const store = createStore([
    { title: 'Pay rent', owner: 'Dana' }, { title: 'Pay supplier', owner: 'Omar' }, { title: 'Call Dana', owner: 'Omar' },
  ]);
  const list = store.list();
  assert.deepStrictEqual(titles(filterTasks(list, { q: 'pay' })), ['Pay rent', 'Pay supplier']);
  assert.deepStrictEqual(titles(filterTasks(list, { owner: 'Omar' })), ['Pay supplier', 'Call Dana']);
  assert.deepStrictEqual(titles(filterTasks(list, { q: 'PAY', owner: 'Omar' })), ['Pay supplier']);
  assert.match(renderPage(list, { filters: { q: 'zzz' } }), /No tasks match/);
});

test('the digest lists overdue tasks first, with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-01-01' },
    { title: 'water plants', priority: 1, due: '2026-01-10' },
    { title: 'call back', priority: 4, due: '2026-03-01' },
    { title: 'filed', priority: 1, due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-01-15'),
    'Overdue:\n- pay rent (Dana), due 2026-01-01\n- water plants, due 2026-01-10\n\nNeeds attention:\n- call back');
});
