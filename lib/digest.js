const { isOverdue, sortTasks, todayString } = require('./tasks');

const line = (task, note = '') => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}${note}`;

/** The plain-text morning digest: what is overdue and what else needs attention today. */
function digest(tasks, today = todayString()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, today));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, today));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, `, due ${task.due}`))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.join('\n\n') || 'Nothing urgent today.';
}

module.exports = { digest };
