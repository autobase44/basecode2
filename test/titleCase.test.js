const test = require('node:test');
const assert = require('node:assert');
const { titleCase } = require('../lib/helpers/titleCase');

test('titleCase capitalizes the first letter of every word', () => {
  assert.strictEqual(titleCase('pay the rent'), 'Pay The Rent');
});

test('titleCase normalizes shouted words and leaves empty text alone', () => {
  assert.strictEqual(titleCase('HELLO world'), 'Hello World');
  assert.strictEqual(titleCase(''), '');
});
