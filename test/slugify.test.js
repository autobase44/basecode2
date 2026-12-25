const test = require('node:test');
const assert = require('node:assert');
const { slugify } = require('../lib/helpers/slugify');

test('words are lowercased and joined with single dashes', () => {
  assert.strictEqual(slugify('Pay the Rent'), 'pay-the-rent');
});

test('surrounding and repeated separators are dropped', () => {
  assert.strictEqual(slugify('  --Water   the plants! -- '), 'water-the-plants');
});

test('accents are folded to plain letters', () => {
  assert.strictEqual(slugify('Café Déjà Vu'), 'cafe-deja-vu');
});

test('empty input gives an empty slug', () => {
  assert.strictEqual(slugify(''), '');
  assert.strictEqual(slugify(undefined), '');
});
