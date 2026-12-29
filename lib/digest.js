const { dayString, isOverdue, sortTasks } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what is overdue and what else needs attention today. */
function digest(tasks, today = dayString()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, today));
  const urgent = open.filter((task) => !isOverdue(task, today) && task.priority >= 4);
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => `${line(task)}, due ${task.due}`)]);
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map(line)]);
  if (!sections.length) return 'Nothing urgent today.';
  return sections.map((lines) => lines.join('\n')).join('\n\n');
}

module.exports = { digest };
