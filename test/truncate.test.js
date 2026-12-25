const test = require('node:test');
const assert = require('node:assert');
const { truncate } = require('../lib/helpers/truncate');

test('truncate leaves short text alone', () => {
  assert.strictEqual(truncate('short', 10), 'short');
});

test('truncate cuts long text and adds an ellipsis within the limit', () => {
  const result = truncate('The quick brown fox jumps', 10);
  assert.strictEqual(result, 'The quick\u2026');
  assert.strictEqual(result.length, 10);
});

test('truncate uses a custom suffix', () => {
  assert.strictEqual(truncate('abcdefghij', 8, '...'), 'abcde...');
});
