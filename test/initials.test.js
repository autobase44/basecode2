const test = require('node:test');
const assert = require('node:assert');
const { initials } = require('../lib/helpers/initials');

test('initials takes the first letter of each word', () => {
  assert.strictEqual(initials('Dana Lee'), 'DL');
});

test('initials uppercases and ignores extra spaces', () => {
  assert.strictEqual(initials('  sam   okoro  '), 'SO');
});

test('initials returns an empty string for empty input', () => {
  assert.strictEqual(initials(''), '');
  assert.strictEqual(initials(null), '');
});
