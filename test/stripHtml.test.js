const test = require('node:test');
const assert = require('node:assert');
const { stripHtml } = require('../lib/helpers/stripHtml');

test('stripHtml removes tags and keeps the text', () => {
  assert.strictEqual(stripHtml('<p>Hello <b>world</b></p>'), 'Hello world');
});

test('stripHtml collapses whitespace left behind by tags', () => {
  assert.strictEqual(stripHtml('<div>one</div>\n\n<div>two</div>'), 'one two');
});

test('stripHtml returns an empty string for empty input', () => {
  assert.strictEqual(stripHtml(''), '');
  assert.strictEqual(stripHtml(null), '');
});
