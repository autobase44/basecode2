const { sortTasks } = require('./tasks');

/** The text for the Monday mail: every open task with who has it. */
function weekly(tasks) {
  return sortTasks(tasks).filter((task) => !task.done).map((task) => `${task.title}, by ${task.owner}`).join('\n');
}

module.exports = { weekly };
