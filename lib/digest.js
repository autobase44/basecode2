const { formatDate, isOverdue, sortTasks, today } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what is overdue, then what else needs attention today. */
function digest(tasks, day = today()) {
  const sorted = sortTasks(tasks);
  const overdue = sorted.filter((task) => isOverdue(task, day)).sort((a, b) => a.due.localeCompare(b.due));
  const urgent = sorted.filter((task) => !task.done && task.priority >= 4 && !isOverdue(task, day));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `${line(task)}, due ${formatDate(task.due)}`)].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map(line)].join('\n'));
  return sections.join('\n\n') || 'Nothing urgent today.';
}

module.exports = { digest };
