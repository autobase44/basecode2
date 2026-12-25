const { isOverdue, todayISO } = require('./due');
const { sortTasks } = require('./tasks');

/** The plain-text morning digest: open tasks that are urgent or overdue. */
function digest(tasks, today = todayISO()) {
  const line = (task) => {
    const owner = task.owner ? ` (${task.owner})` : '';
    const overdue = isOverdue(task, today) ? ` - overdue, was due ${task.due}` : '';
    return `- ${task.title}${owner}${overdue}`;
  };
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, today)));
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map(line)].join('\n');
}

module.exports = { digest };
