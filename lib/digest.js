const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task, extra = []) => {
  const details = [task.owner, ...extra].filter(Boolean).join(', ');
  return `- ${task.title}${details ? ` (${details})` : ''}`;
};

/** The plain-text morning digest: what needs attention today. Overdue tasks come first and are not repeated below. */
function digest(tasks, on = today()) {
  const sorted = sortTasks(tasks);
  const overdue = sorted.filter((task) => isOverdue(task, on));
  const urgent = sorted.filter((task) => !task.done && task.priority >= 4 && !isOverdue(task, on));
  if (!overdue.length && !urgent.length) return 'Nothing urgent today.';
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, [`due ${task.due}`]))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.join('\n\n');
}

module.exports = { digest };
