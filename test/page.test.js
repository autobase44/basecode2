const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

test('a task nobody has taken says it is free to take', () => {
  const store = createStore([{ title: 'Water the plants', priority: 3 }]);
  const page = renderPage(store.list());
  assert.match(page, /<span class="owner"><span class="free">free to take<\/span><\/span>/);
});

test('a task with an owner still shows the name', () => {
  const store = createStore([{ title: 'Pay rent', owner: 'Dana', priority: 5 }]);
  const page = renderPage(store.list());
  assert.match(page, /<span class="owner">Dana<\/span>/);
  assert.doesNotMatch(page, /free to take/);
});
