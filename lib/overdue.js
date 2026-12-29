function isOverdue(task, now = new Date()) {
  if (!task || !task.due) return false;
  return new Date(task.due).getTime() < new Date(now).getTime();
}

module.exports = { isOverdue };
