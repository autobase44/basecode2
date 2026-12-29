const { isOverdue, sortTasks, todayDate } = require('./tasks');

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, today = todayDate()) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, today)));
  if (!urgent.length) return 'Nothing urgent today.';
  const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}${isOverdue(task, today) ? `, overdue since ${task.due}` : ''}`;
  return ['Needs attention:', ...urgent.map(line)].join('\n');
}

module.exports = { digest };
