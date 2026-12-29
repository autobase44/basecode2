const { isOverdue, sortTasks, today } = require('./tasks');

const withOwner = (task) => `${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what is overdue, then what else needs attention today. */
function digest(tasks, day = today()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, day));
  const urgent = open.filter((task) => !isOverdue(task, day) && task.priority >= 4);
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `- ${withOwner(task)}, due ${task.due}`)].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => `- ${withOwner(task)}`)].join('\n'));
  return sections.join('\n\n') || 'Nothing urgent today.';
}

module.exports = { digest };
