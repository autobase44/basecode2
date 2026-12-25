const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, summary, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const NOW = '2026-12-25';
const titles = (tasks) => tasks.map((task) => task.title);

test('the summary counts only the tasks that are done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), NOW), { total: 3, done: 1, open: 2, overdue: 0 });
  assert.match(renderPage(store.list(), { now: NOW }), /1 of 3 done, 2 open</);
});

test('a task can have a due date and is overdue only when open and past due', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-24' }, { title: 'today', due: NOW }, { title: 'later', due: '2027-01-02' },
    { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, NOW))), ['late']);
  const html = renderPage(store.list(), { now: NOW });
  assert.match(html, /class=" overdue" data-id="1"/);
  assert.match(html, /Due 2026-12-24/);
  assert.match(html, /Due 2027-01-02/);
  assert.strictEqual((html.match(/class="badge">Overdue/g) || []).length, 1);
  assert.match(html, /, 1 overdue</);
  assert.throws(() => store.add({ title: 'x', due: 'next week' }), /YYYY-MM-DD/);
});

test('a task title, owner, priority and due date can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  const updated = store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-01-01' });
  assert.deepStrictEqual(updated, { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-01-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

test('a deleted task can be restored with its id and fields', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop', owner: 'Omar', due: '2027-01-01' }]);
  const removed = store.remove(2);
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.strictEqual(store.getDeleted(2).title, 'drop');
  assert.match(renderPage(store.list(), { deleted: removed, now: NOW }), /Deleted “drop”[\s\S]*action="\/tasks\/2\/restore"/);
  assert.deepStrictEqual(store.restore(2), removed);
  assert.deepStrictEqual(titles(store.list()), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
  assert.strictEqual(store.remove(42), null);
});

test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' },
    { title: 'Renew the lease', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'renew' })), ['Renew the domain', 'Renew the lease']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'RENEW', owner: 'Dana' })), ['Renew the domain']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'omar' })), ['Renew the lease']);
  const html = renderPage(tasks, { q: 'renew', owner: 'Dana', now: NOW });
  assert.match(html, /Showing 1 of 3/);
  assert.doesNotMatch(html, /Renew the lease/);
});

test('the digest lists overdue tasks first, then the other urgent ones', () => {
  const tasks = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 }, { title: 'send invoice', owner: 'Lee', priority: 2, due: '2026-12-20' },
    { title: 'old and done', priority: 5, due: '2026-12-01', done: true }, { title: 'call back', priority: 4, due: '2026-12-24' },
  ]).list();
  assert.strictEqual(digest(tasks, NOW),
    'Overdue:\n- call back - due 2026-12-24\n- send invoice (Lee) - due 2026-12-20\n\nNeeds attention:\n- pay rent (Dana)');
  assert.strictEqual(digest([{ id: 1, title: 'x', owner: '', priority: 1, due: '2026-12-01', done: false }], NOW),
    'Overdue:\n- x - due 2026-12-01');
});
