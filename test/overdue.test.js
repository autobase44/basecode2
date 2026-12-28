const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue');

const now = new Date('2026-01-10T12:00:00Z');

test('an open task past its due date is overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-01-09' }, now), true);
});

test('a task due later is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-01-11' }, now), false);
});

test('a done task is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-01-09', done: true }, now), false);
});

test('a task without a due date is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'water plants' }, now), false);
});
