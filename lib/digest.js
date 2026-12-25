const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task) => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}`;

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, on = today()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, on));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, on));
  const sections = [];
  if (overdue.length) sections.push('Overdue:', ...overdue.map((task) => `${line(task)}, due ${task.due}`));
  if (urgent.length) sections.push('Needs attention:', ...urgent.map(line));
  return sections.length ? sections.join('\n') : 'Nothing urgent today.';
}

module.exports = { digest };
