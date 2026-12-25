const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what needs attention today. Overdue tasks come first, then urgent ones. */
function digest(tasks, now = today()) {
  const sorted = sortTasks(tasks);
  const overdue = sorted.filter((task) => isOverdue(task, now));
  const urgent = sorted.filter((task) => !task.done && task.priority >= 4 && !isOverdue(task, now));
  if (!overdue.length && !urgent.length) return 'Nothing urgent today.';
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `${line(task)}, due ${task.due}`)].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map(line)].join('\n'));
  return sections.join('\n\n');
}

module.exports = { digest };
