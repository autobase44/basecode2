const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { renderPage } = require('../lib/page');
const { digest } = require('../lib/digest');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('inside a priority the soonest due comes first and undated tasks last', () => {
  const store = createStore([
    { title: 'no date', priority: 4 },
    { title: 'later', priority: 4, dueDate: '2027-03-01' },
    { title: 'soon', priority: 4, dueDate: '2027-01-05' },
    { title: 'other priority', priority: 5, dueDate: '2027-06-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['other priority', 'soon', 'later', 'no date']);
});

test('a due date must be a real calendar day', () => {
  const store = createStore();
  assert.strictEqual(store.add({ title: 'pay rent', dueDate: '2027-01-31' }).dueDate, '2027-01-31');
  assert.strictEqual(store.add({ title: 'no date', dueDate: '' }).dueDate, '');
  assert.throws(() => store.add({ title: 'bad', dueDate: '31/01/2027' }), /Due date/);
  assert.throws(() => store.add({ title: 'bad', dueDate: '2027-02-30' }), /Due date/);
});

test('only open tasks whose day has passed are overdue', () => {
  const store = createStore([
    { title: 'yesterday', dueDate: '2026-12-30' },
    { title: 'today', dueDate: '2026-12-31' },
    { title: 'tomorrow', dueDate: '2027-01-01' },
    { title: 'undated' },
    { title: 'finished', dueDate: '2026-12-01', done: true },
  ]);
  const [yesterday, today, tomorrow, undated, finished] = sortTasks(store.list());
  assert.deepStrictEqual(
    [yesterday, today, tomorrow, undated, finished].map((task) => isOverdue(task, '2026-12-31')),
    [true, false, false, false, false],
  );
});

test('the page shows the due date and marks overdue tasks', () => {
  const store = createStore([
    { title: 'renew domain', dueDate: '2020-05-04' },
    { title: 'order chairs', dueDate: '2999-01-02' },
  ]);
  const html = renderPage(store.list());
  assert.match(html, /<span class="due overdue">Overdue · 4 May 2020<\/span>/);
  assert.match(html, /<span class="due">Due 2 Jan 2999<\/span>/);
  assert.match(html, /name="dueDate"/);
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
