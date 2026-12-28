// A task is overdue when it has a due date in the past and is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = new Date(task.due);
  const ref = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(due.getTime()) || Number.isNaN(ref.getTime())) return false;
  return due.getTime() < ref.getTime();
}

module.exports = { isOverdue };
