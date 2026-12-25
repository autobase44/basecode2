const { sortTasks } = require('./tasks');

/** The plain-text morning digest: what needs attention today. */
function digest(tasks) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && task.priority <= 2);
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map((task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`)].join('\n');
}

module.exports = { digest };
