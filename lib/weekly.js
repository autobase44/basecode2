const { sortTasks } = require('./tasks');

/** The text for the Monday mail: every open task with who has it. */
function weekly(tasks) {
  return sortTasks(tasks).filter((task) => !task.done).map((task) => {
    const owner = String(task.owner || '').trim();
    return owner ? `${task.title}, by ${owner}` : `${task.title}, free to take`;
  }).join('\n');
}

module.exports = { weekly };
