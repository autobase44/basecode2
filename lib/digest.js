const { isOverdue, sortTasks, today } = require('./tasks');

function line(task, day) {
  const owner = task.owner ? ` (${task.owner})` : '';
  const overdue = isOverdue(task, day) ? ` - overdue, was due ${task.due}` : '';
  return `- ${task.title}${owner}${overdue}`;
}

/** The plain-text morning digest: open tasks that are urgent or overdue. */
function digest(tasks, day = today()) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, day)));
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map((task) => line(task, day))].join('\n');
}

module.exports = { digest };
