const { isOverdue, sortTasks, today } = require('./tasks');

const line = (task, extra = '') => `- ${task.title}${task.owner ? ` (${task.owner})` : ''}${extra}`;

/** The plain-text morning digest: what is overdue and what needs attention today. */
function digest(tasks, now = today()) {
  const sorted = sortTasks(tasks);
  const overdue = sorted.filter((task) => isOverdue(task, now));
  const urgent = sorted.filter((task) => !task.done && task.priority >= 4 && !isOverdue(task, now));
  if (!overdue.length && !urgent.length) return 'Nothing urgent today.';
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, `, due ${task.due}`))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.join('\n\n');
}

module.exports = { digest };
