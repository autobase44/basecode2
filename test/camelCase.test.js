const test = require('node:test');
const assert = require('node:assert');
const { camelCase } = require('../lib/helpers/camelCase');

test('camelCase joins words with capital initials after the first', () => {
  assert.strictEqual(camelCase('pay rent today'), 'payRentToday');
});

test('camelCase handles hyphens and underscores', () => {
  assert.strictEqual(camelCase('Pay-rent_today'), 'payRentToday');
});

test('camelCase returns an empty string for empty input', () => {
  assert.strictEqual(camelCase(''), '');
});
