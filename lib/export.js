const { PRIORITY_LABELS, ownerLabel } = require('./tasks');

const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;

/** Every task as a spreadsheet, in the order they were added. */
function exportCsv(tasks) {
  const rows = tasks.map((task) => [task.title, ownerLabel(task.owner), PRIORITY_LABELS[task.priority], task.done ? 'yes' : 'no']);
  return [['Task', 'Owner', 'Priority', 'Done'], ...rows].map((row) => row.map(cell).join(',')).join('\n');
}

module.exports = { exportCsv };
