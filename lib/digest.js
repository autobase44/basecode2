const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what needs attention today. Overdue tasks are listed once, first. */
function digest(tasks, now = today()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, now));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, now));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `${line(task)}, due ${task.due}`)].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map(line)].join('\n'));
  return sections.length ? sections.join('\n\n') : 'Nothing urgent today.';
}

module.exports = { digest };
