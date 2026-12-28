// A task is overdue when it has a due date before `now` and is still open.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = new Date(task.due);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < new Date(now).getTime();
}

module.exports = { isOverdue };
