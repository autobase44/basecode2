// Writes the sample tasks as CSV to the path given as the first argument.
const fs = require('node:fs');
const path = require('node:path');
const { createStore } = require('../lib/tasks');
const sampleTasks = require('../lib/sample-tasks');

const HEADER = ['id', 'title', 'priority', 'owner', 'done'];

function cell(value) {
  const text = value === undefined || value === null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(tasks) {
  const rows = [HEADER, ...tasks.map((task) => [task.id, task.title, task.priority, task.owner, task.done])];
  return `${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

function writeCsv(tasks, targetPath) {
  const target = path.resolve(targetPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, toCsv(tasks), 'utf8');
  return target;
}

if (require.main === module) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node scripts/export.js <path-to-csv>');
    process.exitCode = 1;
  } else {
    const tasks = createStore(sampleTasks).list();
    console.log(`Wrote ${tasks.length} tasks to ${writeCsv(tasks, target)}`);
  }
}

module.exports = { HEADER, toCsv, writeCsv };
