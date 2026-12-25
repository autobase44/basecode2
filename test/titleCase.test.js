const test = require('node:test');
const assert = require('node:assert');
const { titleCase } = require('../lib/helpers/titleCase');

test('titleCase capitalizes every word', () => {
  assert.strictEqual(titleCase('pay rent today'), 'Pay Rent Today');
});

test('titleCase lowercases the rest of each word', () => {
  assert.strictEqual(titleCase('PAY RENT'), 'Pay Rent');
});

test('titleCase handles empty input', () => {
  assert.strictEqual(titleCase(''), '');
});
