const test = require('node:test');
const assert = require('node:assert');
const { pluralize } = require('../lib/helpers/pluralize');

test('pluralize keeps the singular for one', () => {
  assert.strictEqual(pluralize(1, 'task'), 'task');
});

test('pluralize adds an s for other counts', () => {
  assert.strictEqual(pluralize(2, 'task'), 'tasks');
  assert.strictEqual(pluralize(0, 'task'), 'tasks');
});

test('pluralize uses a given plural form', () => {
  assert.strictEqual(pluralize(3, 'person', 'people'), 'people');
});
