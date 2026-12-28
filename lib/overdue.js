// A task is overdue when it is still open and its due date has already passed.
function isOverdue(task, now = new Date()) {
  if (!task || task.done || !task.due) return false;
  const due = new Date(task.due).getTime();
  if (Number.isNaN(due)) return false;
  return due < new Date(now).getTime();
}

module.exports = { isOverdue };
