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

const { summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

test('a task can have a due date and is overdue only when open and past it', () => {
  const store = createStore();
  const late = store.add({ title: 'late', due: '2026-01-01' });
  const soon = store.add({ title: 'soon', due: '2026-02-01' });
  const none = store.add({ title: 'none' });
  assert.strictEqual(late.due, '2026-01-01');
  assert.strictEqual(isOverdue(late, '2026-01-15'), true);
  assert.strictEqual(isOverdue(soon, '2026-01-15'), false);
  assert.strictEqual(isOverdue(none, '2026-01-15'), false);
  store.toggle(late.id);
  assert.strictEqual(isOverdue(late, '2026-01-15'), false);
  assert.throws(() => store.add({ title: 'bad', due: 'tomorrow' }), /YYYY-MM-DD/);
});

test('the page shows due dates and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', due: '2026-01-01' }, { title: 'soon', due: '2026-02-01' }]);
  const html = renderPage(store.list(), { now: '2026-01-15' });
  assert.match(html, /<li class=" overdue" data-id="1">[\s\S]*Due 2026-01-01[\s\S]*class="badge">Overdue/);
  assert.match(html, /<li class="" data-id="2">[\s\S]*Due 2026-02-01/);
  assert.strictEqual((html.match(/class="badge"/g) || []).length, 1);
});

test('a task title, owner and priority can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ title: task.title, owner: task.owner, priority: task.priority }, { title: 'new', owner: 'Lee', priority: 5 });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /1 to 5/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored with the same id', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.getDeleted(2).title, 'drop');
  assert.strictEqual(store.restore(2).id, 2);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

test('search and the owner filter combine', () => {
  const store = createStore([
    { title: 'Reply to the supplier', owner: 'Omar' }, { title: 'Plan the party', owner: 'Omar' },
    { title: 'Order chairs', owner: 'Omar' }, { title: 'Update the list', owner: 'Dana' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { query: 'THE', owner: 'Omar' })), ['Reply to the supplier', 'Plan the party']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { query: 'the' })).length, 3);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Dana' })), ['Update the list']);
  assert.deepStrictEqual(owners(store.list()), ['Dana', 'Omar']);
});

test('the digest lists overdue open tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-01-01' }, { title: 'file taxes', priority: 2, due: '2026-01-10' },
    { title: 'call back', priority: 4 }, { title: 'old done', priority: 5, due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-01-15'),
    'Overdue:\n- pay rent (Dana), due 2026-01-01\n- file taxes, due 2026-01-10\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'later', due: '2026-02-01' }]).list(), '2026-01-15'), 'Nothing urgent today.');
});
