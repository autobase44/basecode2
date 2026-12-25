const test = require('node:test');
const assert = require('node:assert');
const { reverseWords } = require('../lib/helpers/reverseWords');

test('reverseWords puts the words in the opposite order', () => {
  assert.strictEqual(reverseWords('pay the rent'), 'rent the pay');
});

test('reverseWords keeps each word intact and ignores extra spaces', () => {
  assert.strictEqual(reverseWords('  hello   world  '), 'world hello');
});

test('reverseWords returns an empty string for empty input', () => {
  assert.strictEqual(reverseWords(''), '');
  assert.strictEqual(reverseWords(null), '');
});
