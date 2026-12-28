'use strict';

/**
 * A task is overdue when it has a due date in the past and is not done yet.
 * @param {{due?: string, done?: boolean}} task
 * @param {Date|string|number} [now]
 * @returns {boolean}
 */
function isOverdue(task, now = new Date()) {
  if (!task || !task.due || task.done) return false;
  const due = new Date(task.due);
  const ref = new Date(now);
  if (Number.isNaN(due.getTime()) || Number.isNaN(ref.getTime())) return false;
  return due.getTime() < ref.getTime();
}

module.exports = { isOverdue };
