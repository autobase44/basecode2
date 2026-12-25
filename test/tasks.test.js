const test = require('node:test');
const assert = require('node:assert');
const { createStore, sortTasks, isOverdue } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);

test('the most urgent open task comes first and done tasks go last', () => {
  const store = createStore([
    { title: 'low', priority: 1 }, { title: 'urgent', priority: 5 }, { title: 'done', priority: 5, done: true },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent', 'low', 'done']);
});

test('inside a priority the soonest due task comes first and undated ones go last', () => {
  const store = createStore([
    { title: 'undated', priority: 4 }, { title: 'later', priority: 4, due: '2026-03-10' },
    { title: 'urgent undated', priority: 5 }, { title: 'sooner', priority: 4, due: '2026-03-01' },
  ]);
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['urgent undated', 'sooner', 'later', 'undated']);
});

test('a due date must be a real date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: '2026-02-30' }), /Due date/);
  assert.throws(() => createStore().add({ title: 'x', due: 'tomorrow' }), /Due date/);
  assert.strictEqual(createStore().add({ title: 'x', due: '' }).due, '');
});

test('an open task due before today is overdue, a done or undated one is not', () => {
  const [late, finished, onTime, undated] = createStore([
    { title: 'late', due: '2026-01-01' }, { title: 'finished', due: '2026-01-01', done: true },
    { title: 'on time', due: '2026-01-05' }, { title: 'undated' },
  ]).list();
  assert.deepStrictEqual([late, finished, onTime, undated].map((task) => isOverdue(task, '2026-01-05')), [true, false, false, false]);
});

test('the page shows due dates and marks overdue rows', () => {
  const html = renderPage(createStore([{ title: 'late', due: '2026-01-01' }, { title: 'soon', due: '2026-01-09' }]).list(), '2026-01-05');
  assert.match(html, /<li class="overdue">[\s\S]*Overdue · <time datetime="2026-01-01">/);
  assert.match(html, /Due <time datetime="2026-01-09">/);
  assert.match(html, /<input type="date" name="due">/);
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
