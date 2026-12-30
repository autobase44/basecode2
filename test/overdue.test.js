const test = require('node:test');
const assert = require('node:assert');
const { isOverdue } = require('../lib/overdue');

const now = new Date('2026-12-30T12:00:00Z');

test('an open task with a due date in the past is overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-29' }, now), true);
});

test('a done task is never overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2026-12-29', done: true }, now), false);
});

test('a task due in the future is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: '2027-01-05' }, now), false);
});

test('a task without a due date is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent' }, now), false);
});

test('an unreadable due date is not overdue', () => {
  assert.strictEqual(isOverdue({ title: 'pay rent', due: 'someday' }, now), false);
});
