// A task is overdue when it is still open and its due date has passed.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = new Date(task.due);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < new Date(now).getTime();
}

module.exports = { isOverdue };
