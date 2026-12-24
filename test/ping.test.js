const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');

const PORT = 41234;
let server;

before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Listening')) resolve();
    });
    server.on('exit', (code) => reject(new Error(`server exited with code ${code}`)));
  });
});

after(() => server.kill());

test('GET /ping answers pong', async () => {
  const res = await fetch(`http://127.0.0.1:${PORT}/ping`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(await res.text(), 'pong');
});
