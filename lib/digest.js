const { isOverdue, sortTasks, today } = require('./tasks');

/** The plain-text morning digest: what is urgent or overdue today. */
function digest(tasks, date = today()) {
  const attention = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, date)));
  if (!attention.length) return 'Nothing urgent or overdue today.';
  const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}${isOverdue(task, date) ? ` - overdue, was due ${task.due}` : ''}`;
  return ['Needs attention:', ...attention.map(line)].join('\n');
}

module.exports = { digest };
