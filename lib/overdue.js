// A task is overdue when its due date is in the past and it is not done yet.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = task.due instanceof Date ? task.due : new Date(task.due);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < new Date(now).getTime();
}

module.exports = { isOverdue };
