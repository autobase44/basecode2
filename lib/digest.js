const { formatDate, today } = require('./dates');
const { isOverdue, sortTasks } = require('./tasks');

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, date = today()) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, date)));
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map((task) => {
    const owner = task.owner ? ` (${task.owner})` : '';
    const overdue = isOverdue(task, date) ? ` - overdue, was due ${formatDate(task.due)}` : '';
    return `- ${task.title}${owner}${overdue}`;
  })].join('\n');
}

module.exports = { digest };
