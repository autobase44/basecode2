// A task is overdue when it has a due date in the past and is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = task.due instanceof Date ? task.due : new Date(task.due);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}

module.exports = { isOverdue };
