const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, ownerSummary } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const TODAY = '2027-01-10';
const titles = (tasks) => tasks.map((task) => task.title);
const sample = () => createStore([
  { title: 'late', owner: 'Omar', due: '2027-01-09' },
  { title: 'today', owner: 'omar ', due: '2027-01-10' },
  { title: 'late but done', owner: 'Omar', due: '2027-01-01', done: true },
  { title: 'undated', owner: 'Dana' },
  { title: 'nobody', due: '2027-01-02' },
]).list();

test('each owner gets open, done and overdue counts, A to Z with unowned tasks last', () => {
  assert.deepStrictEqual(ownerSummary(sample(), TODAY), [
    { key: 'dana', owner: 'Dana', open: 1, done: 0, overdue: 0 },
    { key: 'omar', owner: 'Omar', open: 2, done: 1, overdue: 1 },
    { key: '', owner: '', open: 1, done: 0, overdue: 1 },
  ]);
});

test('the filters narrow the list by owner and status, together or alone', () => {
  const pick = (filters) => titles(filterTasks(sample(), filters, TODAY));
  assert.strictEqual(pick({}).length, 5);
  assert.deepStrictEqual(pick({ owner: 'omar' }), ['late', 'today', 'late but done']);
  assert.deepStrictEqual(pick({ owner: '' }), ['nobody']);
  assert.deepStrictEqual(pick({ status: 'done' }), ['late but done']);
  assert.deepStrictEqual(pick({ status: 'overdue' }), ['late', 'nobody']);
  assert.deepStrictEqual(pick({ owner: 'omar', status: 'open' }), ['late', 'today']);
});

test('the summary on the page follows the filters, while the top line counts every task', () => {
  const html = renderPage(sample(), { owner: 'omar', status: 'open', today: TODAY });
  const table = /<table[\s\S]*<\/table>/.exec(html)[0];
  assert.match(table, /Omar<\/th><td>2<\/td><td>0<\/td><td[^>]*>1<\/td>/);
  assert.doesNotMatch(table, /Dana|No owner/);
  assert.match(html, /1 of 5 done, 4 open/);
});

test('a filter that matches nothing says so, and owner names are escaped', () => {
  const tasks = createStore([{ title: 'a', owner: '<b>"x"' }]).list();
  assert.match(renderPage(tasks, { status: 'done', today: TODAY }), /No tasks match these filters/);
  assert.doesNotMatch(renderPage(tasks, { today: TODAY }), /<b>/);
});
