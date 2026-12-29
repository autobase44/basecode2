// A task is overdue when it is still open and its due date is already past.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = task.due instanceof Date ? task.due : new Date(task.due);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}

module.exports = { isOverdue };
