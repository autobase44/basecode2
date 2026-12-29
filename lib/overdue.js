function isOverdue(task, now = Date.now()) {
  if (!task || !task.due) return false;
  if (task.done) return false;
  const due = new Date(task.due).getTime();
  if (Number.isNaN(due)) return false;
  return due < new Date(now).getTime();
}

module.exports = { isOverdue };
