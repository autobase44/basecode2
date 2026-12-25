const { isOverdue, sortTasks, toDateString } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what is overdue, then what else needs attention today. */
function digest(tasks, today = toDateString()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, today)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, today));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `${line(task)}, due ${task.dueDate}`)].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map(line)].join('\n'));
  return sections.join('\n\n') || 'Nothing urgent today.';
}

module.exports = { digest };
