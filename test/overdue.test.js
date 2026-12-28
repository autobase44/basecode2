'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue.js');

const now = new Date('2026-12-28T12:00:00Z');

test('past due and not done is overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-27T12:00:00Z' }, now), true);
});

test('future due date is not overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-29T12:00:00Z' }, now), false);
});

test('completed task is never overdue', () => {
  assert.strictEqual(isOverdue({ due: '2026-12-01T12:00:00Z', done: true }, now), false);
});

test('task without a due date is not overdue', () => {
  assert.strictEqual(isOverdue({}, now), false);
  assert.strictEqual(isOverdue(null, now), false);
});

test('invalid due date is not overdue', () => {
  assert.strictEqual(isOverdue({ due: 'not-a-date' }, now), false);
});
