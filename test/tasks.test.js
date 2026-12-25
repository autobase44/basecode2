const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, sortTasks, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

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

// 1. Done count
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
  assert.match(renderPage(store.list(), { today: TODAY }), /2 of 3 done, 1 open/);
});

// 2. Due dates and overdue
test('a task keeps its due date and is overdue only when open and past due', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-20' }, { title: 'later', due: '2026-12-30' },
    { title: 'late but done', due: '2026-12-20', done: true }, { title: 'today', due: TODAY }, { title: 'undated' },
  ]);
  const overdue = store.list().filter((task) => isOverdue(task, TODAY));
  assert.deepStrictEqual(titles(overdue), ['late']);
  assert.strictEqual(store.get(1).due, '2026-12-20');
  assert.throws(() => store.add({ title: 'x', due: 'next week' }), /YYYY-MM-DD/);
});

test('the page shows due dates and marks overdue rows', () => {
  const html = renderPage(createStore([{ title: 'late', due: '2026-12-20' }, { title: 'later', due: '2026-12-30' }]).list(), { today: TODAY });
  assert.match(html, /<li class="overdue" data-task-id="1">[\s\S]*Overdue · 2026-12-20/);
  assert.match(html, /<li class="" data-task-id="2">[\s\S]*Due 2026-12-30/);
});

// 3. Editing
test('a task can be edited in place', () => {
  const store = createStore([{ title: 'draft', owner: 'Dana', priority: 3 }]);
  store.update(1, { title: 'final', owner: 'Lee', priority: 5, due: '2027-01-02' });
  assert.deepStrictEqual(store.get(1), { id: 1, title: 'final', owner: 'Lee', priority: 5, due: '2027-01-02', done: false });
  assert.throws(() => store.update(1, { title: ' ', priority: 3 }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'final');
  assert.strictEqual(store.update(99, { title: 'x', priority: 3 }), null);
  assert.match(renderPage(store.list()), /action="\/tasks\/1\/edit"[\s\S]*name="title" value="final"/);
});

// 4. Delete and undo
test('a deleted task can be restored with its id', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { deleted: store.deleted(2) }), /Deleted “drop”[\s\S]*action="\/tasks\/2\/restore"/);
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
});

// 5. Search and owner filter
test('search and owner filter work together', () => {
  const tasks = createStore([
    { title: 'Pay the rent', owner: 'Dana' }, { title: 'Pay the supplier', owner: 'Omar' }, { title: 'Call the bank', owner: 'Dana' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'pay' })), ['Pay the rent', 'Pay the supplier']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Pay the rent', 'Call the bank']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PAY', owner: 'Dana' })), ['Pay the rent']);
  const html = renderPage(tasks, { q: 'pay', owner: 'Dana' });
  assert.match(html, /Pay the rent/);
  assert.doesNotMatch(html, /Pay the supplier|Call the bank/);
  assert.match(html, /action="\/tasks\/1\/toggle\?q=pay&owner=Dana"/);
  assert.match(renderPage(tasks, { q: 'nothing' }), /No tasks match/);
});

// 6. Digest
test('the digest lists overdue tasks first, without repeating them', () => {
  const tasks = createStore([
    { title: 'renew domain', owner: 'Dana', priority: 5, due: '2026-12-20' }, { title: 'file taxes', priority: 2, due: '2026-12-24' },
    { title: 'call back', priority: 4 }, { title: 'old and done', due: '2026-12-01', done: true },
  ]).list();
  assert.strictEqual(digest(tasks, TODAY),
    'Overdue:\n- renew domain (Dana), due 2026-12-20\n- file taxes, due 2026-12-24\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(tasks.slice(1, 2), TODAY), 'Overdue:\n- file taxes, due 2026-12-24');
});
