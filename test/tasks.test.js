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

test('the summary counts only the done tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), '2026-01-01'), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
});

test('a task with a past due date is overdue until it is done', () => {
  const store = createStore([
    { title: 'late', due: '2026-01-01' }, { title: 'soon', due: '2026-02-01' }, { title: 'late but done', due: '2026-01-01', done: true }, { title: 'no date' },
  ]);
  const date = '2026-01-15';
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, date))), ['late']);
  assert.throws(() => store.add({ title: 'x', due: 'tomorrow' }), /YYYY-MM-DD/);
  const html = renderPage(store.list(), { date });
  assert.match(html, /<li class="overdue" data-id="1">/);
  assert.match(html, /value="2026-02-01"/);
  assert.strictEqual(html.match(/class="badge">Overdue/g).length, 1);
  assert.match(html, /, 1 overdue</);
});

test('a task can be edited and keeps its id and done state', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, done: true }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual(task, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '', done: true });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored with the same id', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  store.remove(1);
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.match(renderPage(store.list(), { deleted: store.deleted(1) }), /Deleted “a”\. <button>Undo<\/button>/);
  store.restore(1);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['a', 'b']);
  assert.strictEqual(store.restore(1), null);
  assert.strictEqual(store.remove(42), null);
});

test('search and owner filter combine', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' }, { title: 'Renew the lease', owner: 'Omar' },
  ]);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'renew' })), ['Renew the domain', 'Renew the lease']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'RENEW', owner: 'Dana' })), ['Renew the domain']);
  assert.deepStrictEqual(titles(filterTasks(store.list(), { q: 'omar' })), ['Renew the lease']);
  const html = renderPage(store.list(), { q: 'renew', owner: 'Dana' });
  assert.match(html, /Renew the domain/);
  assert.doesNotMatch(html, /Renew the lease|price list/);
  assert.match(html, /name="back" value="\/\?q=renew&amp;owner=Dana"/);
});

test('the digest lists overdue tasks first, without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-01-01' }, { title: 'file taxes', priority: 2, due: '2026-01-10' },
    { title: 'call back', priority: 4 }, { title: 'old', due: '2026-01-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), '2026-01-15'),
    'Overdue:\n- pay rent (Dana, due 2026-01-01)\n- file taxes (due 2026-01-10)\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest(createStore([{ title: 'later', due: '2026-02-01' }]).list(), '2026-01-15'), 'Nothing urgent today.');
});
