const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue');

const now = new Date('2026-12-29T09:00:00Z');

test('a task due before now and still open is overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-28T09:00:00Z' }, now), true);
});

test('a task due later is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-30T09:00:00Z' }, now), false);
});

test('a done task or one without a due date is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-01T09:00:00Z', done: true }, now), false);
  assert.strictEqual(isOverdue({ title: 'pay rent' }, now), false);
});
