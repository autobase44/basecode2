const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task, extra = '') => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}${extra}`;

/** The plain-text morning digest: what needs attention today. Overdue tasks are listed once, under Overdue. */
function digest(tasks, day = today()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, day));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, day));
  if (!overdue.length && !urgent.length) return 'Nothing urgent today.';
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, `, due ${task.due}`))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.join('\n\n');
}

module.exports = { digest };
