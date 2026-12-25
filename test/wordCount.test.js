const test = require('node:test');
const assert = require('node:assert');
const { wordCount } = require('../lib/helpers/wordCount');

test('wordCount counts words separated by spaces', () => {
  assert.strictEqual(wordCount('pay the rent'), 3);
});

test('wordCount ignores repeated and trailing whitespace', () => {
  assert.strictEqual(wordCount('  one   two  '), 2);
});

test('wordCount is zero for empty input', () => {
  assert.strictEqual(wordCount(''), 0);
  assert.strictEqual(wordCount(null), 0);
});
