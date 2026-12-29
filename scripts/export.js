// Writes every sample task to a CSV file: node scripts/export.js <path>
const fs = require('node:fs');
const path = require('node:path');
const { createStore } = require('../lib/tasks');
const { SAMPLE_TASKS } = require('../lib/sample-tasks');

const COLUMNS = ['id', 'title', 'priority', 'owner', 'done'];

const cell = (value) => {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (tasks) => [COLUMNS, ...tasks.map((task) => COLUMNS.map((column) => task[column]))]
  .map((row) => row.map(cell).join(','))
  .join('\r\n');

const target = process.argv[2];
if (!target) {
  console.error('Usage: node scripts/export.js <path to the csv file>');
  process.exit(1);
}

const file = path.resolve(target);
fs.mkdirSync(path.dirname(file), { recursive: true });
const tasks = createStore(SAMPLE_TASKS).list();
fs.writeFileSync(file, `${toCsv(tasks)}\r\n`);
console.log(`Wrote ${tasks.length} tasks to ${file}`);
