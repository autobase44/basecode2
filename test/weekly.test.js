const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { weekly } = require('../lib/weekly');

test('the weekly mail says a task nobody has taken is free to take', () => {
  const store = createStore([
    { title: 'pay rent', owner: 'Dana', priority: 5 },
    { title: 'water plants', priority: 2 },
  ]);
  assert.strictEqual(weekly(store.list()), 'pay rent, by Dana\nwater plants, free to take');
});
