const { isOverdue, sortTasks, today } = require('./tasks');

/** The plain-text morning digest: what needs attention today, urgent or overdue. */
function digest(tasks, day = today()) {
  const listed = sortTasks(tasks).filter((task) => !task.done && (task.priority >= 4 || isOverdue(task, day)));
  if (!listed.length) return 'Nothing urgent today.';
  const line = (task) => {
    const owner = task.owner ? ` (${task.owner})` : '';
    const overdue = isOverdue(task, day) ? ` - overdue, was due ${task.due}` : '';
    return `- ${task.title}${owner}${overdue}`;
  };
  return ['Needs attention:', ...listed.map(line)].join('\n');
}

module.exports = { digest };
