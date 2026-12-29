const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { toCsv, writeCsv } = require('../scripts/export');
const { createStore } = require('../lib/tasks');
const sampleTasks = require('../lib/sample-tasks');

test('the csv has a header and every sample task', () => {
  const lines = toCsv(createStore(sampleTasks).list()).trimEnd().split('\r\n');
  assert.strictEqual(lines[0], 'id,title,priority,owner,done');
  assert.strictEqual(lines.length, sampleTasks.length + 1);
  assert.strictEqual(lines[1], '1,Renew the domain,5,Dana,false');
});

test('cells with commas or quotes are quoted and escaped', () => {
  const csv = toCsv([{ id: 7, title: 'Order chairs, then "test" them', priority: 2, owner: 'Lee', done: false }]);
  assert.ok(csv.includes('7,"Order chairs, then ""test"" them",2,Lee,false'));
});

test('writing to a nested path creates the missing folders', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'export-'));
  try {
    const target = path.join(dir, 'deep', 'nested', 'tasks.csv');
    const written = writeCsv(createStore(sampleTasks).list(), target);
    assert.strictEqual(written, target);
    assert.ok(fs.readFileSync(target, 'utf8').startsWith('id,title,priority,owner,done\r\n'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
