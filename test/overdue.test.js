const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue');

const now = new Date('2026-06-15T12:00:00Z');

test('a task past its due date is overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-06-14T09:00:00Z' }, now), true);
});

test('a task due later is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'water plants', due: '2026-06-16T09:00:00Z' }, now), false);
});

test('a done task is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'order chairs', due: '2026-06-01T09:00:00Z', done: true }, now), false);
});

test('a task without a due date is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'plan the summer party' }, now), false);
});
