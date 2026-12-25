const test = require('node:test');
const assert = require('node:assert');
const { initials } = require('../lib/helpers/initials');

test('initials takes the first letter of each name word', () => {
  assert.strictEqual(initials('Dana Smith'), 'DS');
  assert.strictEqual(initials('  dana   smith '), 'DS');
});

test('initials handles a single word and empty input', () => {
  assert.strictEqual(initials('Dana'), 'D');
  assert.strictEqual(initials(''), '');
});
