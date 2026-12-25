const { sortTasks, isOverdue, today } = require('./tasks');

const line = (task, extra = '') => {
  const details = [task.owner, extra].filter(Boolean).join(', ');
  return `- ${task.title}${details ? ` (${details})` : ''}`;
};

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, on = today()) {
  const open = sortTasks(tasks).filter((task) => !task.done);
  const overdue = open.filter((task) => isOverdue(task, on));
  const urgent = open.filter((task) => task.priority >= 4 && !isOverdue(task, on));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, `due ${task.due}`))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.length ? sections.join('\n\n') : 'Nothing urgent today.';
}

module.exports = { digest };
