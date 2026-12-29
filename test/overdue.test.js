const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue');

const now = new Date('2026-12-29T12:00:00Z');

test('an open task whose due date has passed is overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-28T09:00:00Z' }, now), true);
});

test('an open task due later is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-30T09:00:00Z' }, now), false);
});

test('a done task is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-01T09:00:00Z', done: true }, now), false);
});

test('a task without a due date is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'water plants' }, now), false);
});
