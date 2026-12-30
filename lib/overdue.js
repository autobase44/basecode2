// A task is overdue when it has a due date in the past and is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = task.due instanceof Date ? task.due : new Date(task.due);
  const reference = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(due.getTime()) || Number.isNaN(reference.getTime())) return false;
  return due.getTime() < reference.getTime();
}

module.exports = { isOverdue };
