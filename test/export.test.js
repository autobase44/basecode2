const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('the export writes every sample task into a folder that does not exist yet', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tasks-export-'));
  const file = path.join(dir, 'missing', 'out', 'tasks.csv');
  try {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'export.js'), file]);
    const rows = fs.readFileSync(file, 'utf8').trimEnd().split('\r\n');
    assert.strictEqual(rows[0], 'id,title,priority,owner,done');
    assert.strictEqual(rows.length, 6);
    assert.ok(rows.includes('1,Renew the domain,5,Dana,false'));
    assert.ok(rows.includes('4,Order new chairs,2,Lee,true'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
