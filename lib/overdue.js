// A task is overdue when its due date has passed and it is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = new Date(task.due);
  const reference = new Date(now);
  if (Number.isNaN(due.getTime()) || Number.isNaN(reference.getTime())) return false;
  return due.getTime() < reference.getTime();
}

module.exports = { isOverdue };
