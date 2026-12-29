// A task is overdue when it has a due date that has passed and it is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = task.due instanceof Date ? task.due : new Date(task.due);
  const at = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(due.getTime()) || Number.isNaN(at.getTime())) return false;
  return due.getTime() < at.getTime();
}

module.exports = { isOverdue };
