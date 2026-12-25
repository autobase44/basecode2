const test = require('node:test');
const assert = require('node:assert');
const { slugify } = require('../lib/helpers/slugify');

test('slugify lowercases and hyphenates words', () => {
  assert.strictEqual(slugify('Pay Rent Today'), 'pay-rent-today');
});

test('slugify trims punctuation and stray hyphens', () => {
  assert.strictEqual(slugify('  Hello, World!  '), 'hello-world');
});

test('slugify returns an empty string for empty input', () => {
  assert.strictEqual(slugify(''), '');
  assert.strictEqual(slugify(null), '');
});
