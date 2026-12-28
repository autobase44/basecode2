const { ownerLabel, sortTasks } = require('./tasks');

/** The plain-text morning digest: what needs attention today. */
function digest(tasks) {
  const urgent = sortTasks(tasks).filter((task) => !task.done && task.priority >= 4);
  if (!urgent.length) return 'Nothing urgent today.';
  return ['Needs attention:', ...urgent.map((task) => `- ${task.title} (${ownerLabel(task.owner)})`)].join('\n');
}

module.exports = { digest };
