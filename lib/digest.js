const { isOverdue, sortTasks } = require('./tasks');

function line(task, now) {
  const owner = task.owner ? ` (${task.owner})` : '';
  const overdue = isOverdue(task, now) ? `, overdue since ${task.due}` : '';
  return `- ${task.title}${owner}${overdue}`;
}

/** The plain-text morning digest: what needs attention today, urgent or overdue. */
function digest(tasks, now) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, now)));
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map((task) => line(task, now))].join('\n');
}

module.exports = { digest };
