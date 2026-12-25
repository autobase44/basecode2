const test = require('node:test');
const assert = require('node:assert');
const { createStore, summary, isOverdue, filterTasks, owners } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);
const TODAY = '2026-12-25';

// 1. Done count
test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 1, open: 2 });
  assert.match(renderPage(store.list()), /1 of 3 done, 2 open/);
  store.toggle(1);
  assert.deepStrictEqual(summary(store.list()), { total: 3, done: 2, open: 1 });
});

// 2. Due dates and overdue
test('a task keeps its due date and rejects a malformed one', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'pay', due: '2026-12-31' }).due, '2026-12-31');
  assert.strictEqual(store.add({ title: 'no date' }).due, '');
  assert.throws(() => store.add({ title: 'bad', due: '31/12/2026' }), /YYYY-MM-DD/);
});

test('only open tasks due before today are overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: false }, TODAY), true);
  assert.strictEqual(isOverdue({ due: TODAY, done: false }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '2026-12-24', done: true }, TODAY), false);
  assert.strictEqual(isOverdue({ due: '', done: false }, TODAY), false);
});

test('the page shows the due date and marks overdue rows', () => {
  const store = createStore([{ title: 'late', due: '2026-12-01' }, { title: 'later', due: '2027-01-10' }]);
  const html = renderPage(store.list(), { today: TODAY });
  assert.match(html, /<li class="overdue" data-id="1">/);
  assert.match(html, /Overdue · due 2026-12-01/);
  assert.match(html, /<li class="" data-id="2">/);
  assert.match(html, /<span class="due">due 2027-01-10<\/span>/);
});

// 3. Editing
test('a task can be edited and keeps fields that were not sent', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 2, due: '2026-12-30' }]);
  const task = store.update(1, { title: ' new ', owner: 'Lee', priority: 5 });
  assert.deepStrictEqual({ ...task }, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2026-12-30', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.list()[0].title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'a' }, { title: 'b' }]);
  assert.strictEqual(store.remove(1).title, 'a');
  assert.deepStrictEqual(titles(store.list()), ['b']);
  assert.strictEqual(store.deleted(1).title, 'a');
  assert.strictEqual(store.restore(1).id, 1);
  assert.deepStrictEqual(titles(store.list()).sort(), ['a', 'b']);
  assert.strictEqual(store.deleted(1), null);
  assert.strictEqual(store.restore(1), null);
});

test('the page offers an undo for a deleted task', () => {
  const html = renderPage([], { undo: { id: 7, title: 'gone' } });
  assert.match(html, /Deleted “gone”/);
  assert.match(html, /action="\/tasks\/7\/restore"/);
});

// 5. Search and owner filter
test('search and owner filter work together', () => {
  const store = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Reply to the supplier', owner: 'Omar' },
  ]);
  const tasks = store.list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'THE' })), titles(tasks));
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(filterTasks(tasks, { q: 'price', owner: 'Omar' }), []);
  assert.deepStrictEqual(owners(tasks), ['Dana', 'Omar']);
  const html = renderPage(tasks, { q: 'price', owner: 'Dana' });
  assert.match(html, /Showing 1 of 3/);
  assert.match(html, /action="\/tasks\/2\/toggle\?q=price&owner=Dana"/);
});

// 6. Digest
test('the digest lists overdue tasks first without repeating them', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'water plants', priority: 1, due: '2026-12-01' },
    { title: 'call back', priority: 4 },
    { title: 'filed', priority: 1, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), TODAY),
    'Overdue:\n- pay rent (Dana, due 2026-12-20)\n- water plants (due 2026-12-01)\n\nNeeds attention:\n- call back');
  assert.strictEqual(digest([{ title: 'x', priority: 1, due: '2026-12-01', done: false }], TODAY), 'Overdue:\n- x (due 2026-12-01)');
});
