// Whether a task's due date has already passed.
function isOverdue(task, now = new Date()) {
  if (!task || !task.dueDate) return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < new Date(now).getTime();
}

module.exports = { isOverdue };
