const test = require('node:test');
const assert = require('node:assert');
const { slugify } = require('../lib/helpers/slugify');

test('slugify lowercases words and joins them with hyphens', () => {
  assert.strictEqual(slugify('Hello, World!'), 'hello-world');
});

test('slugify drops leading and trailing separators', () => {
  assert.strictEqual(slugify('  --Pay Rent --'), 'pay-rent');
  assert.strictEqual(slugify(''), '');
});
