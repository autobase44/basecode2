const { isOverdue, sortTasks, today } = require('./tasks');

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, day = today()) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, day)));
  if (!urgent.length) return 'Nothing urgent today.';
  const line = (task) => {
    const owner = task.owner ? ` (${task.owner})` : '';
    const overdue = isOverdue(task, day) ? `, overdue since ${task.due}` : '';
    return `- ${task.title}${owner}${overdue}`;
  };
  return ['Needs attention:', ...urgent.map(line)].join('\n');
}

module.exports = { digest };
