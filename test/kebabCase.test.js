const test = require('node:test');
const assert = require('node:assert');
const { kebabCase } = require('../lib/helpers/kebabCase');

test('kebabCase joins words with hyphens', () => {
  assert.strictEqual(kebabCase('Pay Rent Today'), 'pay-rent-today');
});

test('kebabCase splits camel case words', () => {
  assert.strictEqual(kebabCase('payRentToday'), 'pay-rent-today');
});

test('kebabCase returns an empty string for empty input', () => {
  assert.strictEqual(kebabCase(''), '');
});
