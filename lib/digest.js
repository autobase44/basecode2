const { sortTasks, isOverdue, todayISO } = require('./tasks');

const line = (task, extra) => {
  const details = [task.owner, extra].filter(Boolean).join(', ');
  return `- ${task.title}${details ? ` (${details})` : ''}`;
};

/** The plain-text morning digest: what needs attention today. */
function digest(tasks, today = todayISO()) {
  const sorted = sortTasks(tasks);
  const overdue = sorted.filter((task) => isOverdue(task, today));
  const urgent = sorted.filter((task) => !task.done && task.priority >= 4 && !overdue.includes(task));
  const sections = [];
  if (overdue.length) sections.push(['Overdue:', ...overdue.map((task) => line(task, `due ${task.due}`))].join('\n'));
  if (urgent.length) sections.push(['Needs attention:', ...urgent.map((task) => line(task))].join('\n'));
  return sections.length ? sections.join('\n\n') : 'Nothing urgent today.';
}

module.exports = { digest };
