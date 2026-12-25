const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, owners, sortTasks, summary, today } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const DAY = '2026-06-15';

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
  assert.strictEqual(digest(store.list(), DAY), 'Needs attention:\n- pay rent (Dana)\n- call back');
});

// 1. Done count
test('the summary counts only the done tasks', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), DAY), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list(), { day: DAY }), /1 of 3 done, 2 open</);
});

// 2. Due dates and overdue
test('a task keeps its due date and rejects a malformed one', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'file taxes', dueDate: '2026-06-30' }).dueDate, '2026-06-30');
  assert.strictEqual(store.add({ title: 'no date' }).dueDate, '');
  assert.throws(() => store.add({ title: 'bad', dueDate: 'next week' }), /YYYY-MM-DD/);
});

test('an open task past its due date is overdue, a done or future one is not', () => {
  assert.strictEqual(isOverdue({ done: false, dueDate: '2026-06-14' }, DAY), true);
  assert.strictEqual(isOverdue({ done: false, dueDate: DAY }, DAY), false);
  assert.strictEqual(isOverdue({ done: true, dueDate: '2026-06-14' }, DAY), false);
  assert.strictEqual(isOverdue({ done: false, dueDate: '' }, DAY), false);
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([{ title: 'late', dueDate: '2026-06-01' }, { title: 'later', dueDate: '2026-07-01' }]);
  const html = renderPage(store.list(), { day: DAY });
  assert.match(html, /<li class=" overdue" data-task-id="1">/);
  assert.match(html, /<li class="" data-task-id="2">/);
  assert.match(html, /value="2026-07-01"/);
  assert.strictEqual(html.match(/class="badge">Overdue</g).length, 1);
  assert.match(html, /, 1 overdue</);
});

test('today is the local calendar day', () => {
  assert.strictEqual(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

// 3. Editing in place
test('a task can be edited and invalid edits are refused', () => {
  const store = createStore([{ title: 'draft', owner: 'Dana', priority: 2 }]);
  const task = store.update(1, { title: ' final ', owner: 'Lee', priority: 5, dueDate: '2026-07-01' });
  assert.deepStrictEqual(task, { id: 1, title: 'final', owner: 'Lee', priority: 5, dueDate: '2026-07-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.list()[0].title, 'final');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('each row has editable title, owner and priority fields', () => {
  const html = renderPage(createStore([{ title: 'draft', owner: 'Dana', priority: 4 }]).list(), { day: DAY });
  assert.match(html, /<input form="edit-1" class="title" name="title" value="draft"/);
  assert.match(html, /<input form="edit-1" class="owner" name="owner" value="Dana"/);
  assert.match(html, /<option value="4" selected>High/);
  assert.match(html, /action="\/tasks\/1\/edit"/);
});

// 4. Delete and undo
test('a deleted task can be restored with its id and fields', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', owner: 'Omar' }]);
  assert.strictEqual(store.remove(2).title, 'b');
  assert.deepStrictEqual(titles(store.list()), ['a']);
  assert.strictEqual(store.deletedTask(2).title, 'b');
  assert.deepStrictEqual(store.restore(2), { id: 2, title: 'b', owner: 'Omar', priority: 3, dueDate: '', done: false });
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(99), null);
});

test('the page offers undo for the just-deleted task', () => {
  const store = createStore([{ title: 'gone' }]);
  const html = renderPage([], { undo: store.remove(1), day: DAY });
  assert.match(html, /Deleted “gone”/);
  assert.match(html, /action="\/tasks\/1\/restore"/);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Renew the lease', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'renew' })), ['Renew the domain', 'Renew the lease']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'RENEW', owner: 'Dana' })), ['Renew the domain']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'omar' })), ['Renew the lease']);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
});

test('the page keeps the search and owner in the filter form', () => {
  const tasks = createStore([{ title: 'a', owner: 'Dana' }, { title: 'b', owner: 'Omar' }]).list();
  const html = renderPage(tasks, { q: 'zzz', owner: 'Omar', day: DAY });
  assert.match(html, /name="q" value="zzz"/);
  assert.match(html, /<option value="Omar" selected>/);
  assert.match(html, /No tasks match/);
});

// 6. Digest
test('the digest lists overdue tasks first with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'send invoice', owner: 'Omar', priority: 2, dueDate: '2026-06-10' },
    { title: 'old and done', priority: 5, dueDate: '2026-06-01', done: true }, { title: 'due later', priority: 1, dueDate: '2026-07-01' },
  ]);
  assert.strictEqual(digest(store.list(), DAY),
    'Overdue:\n- send invoice (Omar), due 2026-06-10\n\nNeeds attention:\n- pay rent (Dana)');
});

test('an overdue urgent task is listed once, under overdue', () => {
  const store = createStore([{ title: 'renew', priority: 5, dueDate: '2026-06-01' }]);
  assert.strictEqual(digest(store.list(), DAY), 'Overdue:\n- renew, due 2026-06-01');
});
