const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { postOnce } = require('../lib/chat');

function startChat(onRequest) {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      received.push(body);
      onRequest(res);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, received, url: `http://127.0.0.1:${server.address().port}/hook` }));
  });
}

function runReminder(url) {
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(__dirname, '..', 'scripts', 'remind.js'), 'Standup in 5'],
      { env: { ...process.env, CHAT_WEBHOOK_URL: url } },
      (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr }));
  });
}

test('a chat that answers after the timeout gets the reminder once', async () => {
  const chat = await startChat((res) => setTimeout(() => { res.writeHead(200); res.end('ok'); }, 4000));
  process.env.CHAT_WEBHOOK_URL = chat.url;
  await assert.rejects(postOnce('Standup in 5'), (error) => error.maybeDelivered === true);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepStrictEqual(chat.received, ['{"text":"Standup in 5"}']);
  chat.server.close();
});

test('a chat that answers with an error gets the reminder once', async () => {
  const chat = await startChat((res) => { res.writeHead(500); res.end('nope'); });
  process.env.CHAT_WEBHOOK_URL = chat.url;
  await assert.rejects(postOnce('Standup in 5'), (error) => error.maybeDelivered === true && /answered 500/.test(error.message));
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.strictEqual(chat.received.length, 1);
  chat.server.close();
});

test('a reminder the chat may already have does not exit as a failure', async () => {
  const chat = await startChat((res) => { res.writeHead(500); res.end('nope'); });
  const run = await runReminder(chat.url);
  assert.strictEqual(run.code, 0);
  assert.match(run.stderr, /answered 500/);
  assert.strictEqual(chat.received.length, 1);
  chat.server.close();
});

test('an unreachable chat still fails instead of reporting the reminder posted', async () => {
  const closed = await startChat(() => {});
  await new Promise((resolve) => closed.server.close(resolve));
  process.env.CHAT_WEBHOOK_URL = closed.url;
  await assert.rejects(postOnce('Standup in 5'), (error) => error.maybeDelivered === undefined);
  const run = await runReminder(closed.url);
  assert.strictEqual(run.code, 1);
});
