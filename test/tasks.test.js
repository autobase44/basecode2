const test = require('node:test');
const assert = require('node:assert');
const { createStore, filterTasks, isOverdue, matchesFilter, sortTasks, summary } = require('../lib/tasks');
const { digest } = require('../lib/digest');
const { renderPage } = require('../lib/page');

const titles = (tasks) => tasks.map((task) => task.title);
const DAY = '2026-12-25';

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
test('the summary counts only finished tasks as done', () => {
  const store = createStore([{ title: 'a' }, { title: 'b', done: true }, { title: 'c' }]);
  assert.deepStrictEqual(summary(store.list(), DAY), { total: 3, done: 1, open: 2, overdue: 0 });
  store.toggle(1);
  assert.strictEqual(summary(store.list(), DAY).done, 2);
  assert.match(renderPage(store.list(), { day: DAY }), /2 of 3 done, 1 open/);
});

// 2. Due dates and overdue
test('a task is overdue only when it is open and its due date has passed', () => {
  const store = createStore([
    { title: 'late', due: '2026-12-24' }, { title: 'today', due: DAY }, { title: 'late but done', due: '2026-12-01', done: true }, { title: 'no date' },
  ]);
  assert.deepStrictEqual(titles(store.list().filter((task) => isOverdue(task, DAY))), ['late']);
  assert.strictEqual(summary(store.list(), DAY).overdue, 1);
});

test('the page shows due dates and marks overdue rows', () => {
  const store = createStore([{ title: 'late', due: '2026-12-24' }, { title: 'later', due: '2027-01-10' }]);
  const html = renderPage(store.list(), { day: DAY });
  assert.match(html, /<li class="overdue" data-id="1"/);
  assert.match(html, /<li class="" data-id="2"/);
  assert.match(html, /value="2027-01-10"/);
  assert.strictEqual(html.match(/class="badge">Overdue/g).length, 1);
  assert.match(html, /1 overdue/);
});

test('a due date must be a calendar date', () => {
  assert.throws(() => createStore().add({ title: 'x', due: 'next week' }), /YYYY-MM-DD/);
});

// 3. Editing
test('a task title, owner, priority and due date can be edited', () => {
  const store = createStore([{ title: 'old', owner: 'Dana', priority: 3 }]);
  store.update(1, { title: ' new ', owner: 'Lee', priority: 5, due: '2027-01-01' });
  assert.deepStrictEqual(store.get(1), { id: 1, title: 'new', owner: 'Lee', priority: 5, due: '2027-01-01', done: false });
  assert.throws(() => store.update(1, { title: '' }), /needs a title/);
  assert.throws(() => store.update(1, { priority: 9 }), /Priority/);
  assert.strictEqual(store.get(1).title, 'new');
  assert.strictEqual(store.update(99, { title: 'x' }), null);
});

// 4. Delete and undo
test('a deleted task can be restored', () => {
  const store = createStore([{ title: 'keep' }, { title: 'drop' }]);
  assert.strictEqual(store.remove(2).title, 'drop');
  assert.deepStrictEqual(titles(store.list()), ['keep']);
  assert.match(renderPage(store.list(), { deleted: store.deleted(2), day: DAY }), /Deleted “drop”[\s\S]*\/tasks\/2\/restore/);
  assert.strictEqual(store.restore(2).title, 'drop');
  assert.deepStrictEqual(titles(sortTasks(store.list())), ['keep', 'drop']);
  assert.strictEqual(store.restore(2), null);
});

// 5. Search and owner filter
test('search and owner filter combine', () => {
  const tasks = createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
  ]).list();
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'the' })), titles(tasks));
  assert.deepStrictEqual(titles(filterTasks(tasks, { owner: 'Dana' })), ['Renew the domain', 'Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'PRICE', owner: 'Dana' })), ['Update the price list']);
  assert.deepStrictEqual(titles(filterTasks(tasks, { q: 'price', owner: 'Omar' })), []);
  const html = renderPage(tasks, { day: DAY });
  assert.match(html, /<select name="owner" aria-label="Filter by owner"><option value="">All owners<\/option><option value="Dana">Dana<\/option><option value="Omar">Omar<\/option><\/select>/);
  assert.match(html, /data-title="Renew the domain" data-owner="Dana"/);
  assert.ok(html.includes(matchesFilter.toString()), 'the page filters with the same rule');
});

test('the page script filters rows by search and owner together', () => {
  const vm = require('node:vm');
  const html = renderPage(createStore([
    { title: 'Renew the domain', owner: 'Dana' }, { title: 'Update the price list', owner: 'Dana' }, { title: 'Reply to the supplier', owner: 'Omar' },
  ]).list(), { day: DAY });
  const listeners = {};
  const el = (props = {}) => ({ hidden: false, textContent: '', addEventListener: (type, fn) => { listeners[type] = fn; }, ...props });
  const rows = [...html.matchAll(/data-title="([^"]*)" data-owner="([^"]*)"/g)].map(([, title, owner]) => el({ dataset: { title, owner } }));
  const search = el({ value: '' });
  const owner = el({ value: '', selectedIndex: 0 });
  const nodes = { '.clear': el(), '[data-testid=showing]': el(), '[data-testid=no-match]': el() };
  const form = el({ elements: { q: search, owner }, querySelector: (s) => nodes[s] });
  const document = { querySelector: (s) => (s === '.filters' ? form : nodes[s]), querySelectorAll: () => rows };
  const sessionStorage = { getItem: () => null, setItem: () => {} };
  vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], { document, sessionStorage, JSON, Array, Boolean });
  const visible = () => rows.filter((row) => !row.hidden).map((row) => row.dataset.title);
  assert.strictEqual(visible().length, 3);
  search.value = 'the'; owner.value = 'Dana'; listeners.change();
  assert.deepStrictEqual(visible(), ['Renew the domain', 'Update the price list']);
  search.value = 'price'; listeners.input();
  assert.deepStrictEqual(visible(), ['Update the price list']);
  assert.strictEqual(nodes['[data-testid=showing]'].textContent, 'Showing 1 of 3 tasks');
  owner.value = 'Omar'; listeners.change();
  assert.deepStrictEqual(visible(), []);
  assert.strictEqual(nodes['[data-testid=no-match]'].hidden, false);
});

// 6. Digest
test('the digest lists overdue tasks first with their due date', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5, due: '2026-12-20' },
    { title: 'file taxes', priority: 2, due: '2026-12-24' },
    { title: 'call back', priority: 4 },
    { title: 'old and done', priority: 5, due: '2026-12-01', done: true },
  ]);
  assert.strictEqual(digest(store.list(), DAY),
    'Overdue:\n- pay rent (Dana), due 2026-12-20\n- file taxes, due 2026-12-24\n\nNeeds attention:\n- call back');
});
