const test = require('node:test');
const assert = require('node:assert');
const { truncate } = require('../lib/helpers/truncate');

test('truncate leaves short text alone', () => {
  assert.strictEqual(truncate('pay rent', 20), 'pay rent');
});

test('truncate cuts long text to the limit with an ellipsis', () => {
  const result = truncate('Hello world, this is long', 10);
  assert.strictEqual(result, 'Hello wor\u2026');
  assert.strictEqual(result.length, 10);
});
