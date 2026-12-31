const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { postOnce } = require('../lib/chat');

// A stand-in team chat that records every line it receives.
function startChat({ answerAfterMs = 0, status = 200 } = {}) {
  const posts = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      posts.push(JSON.parse(body).text);
      setTimeout(() => { res.writeHead(status); res.end('ok'); }, answerAfterMs);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({
      posts,
      url: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }),
    }));
  });
}

test('a chat that answers slowly gets the reminder once', async () => {
  const chat = await startChat({ answerAfterMs: 4000 });
  process.env.CHAT_WEBHOOK_URL = chat.url;
  try {
    await assert.rejects(postOnce('Please look at the task list.'));
    assert.deepStrictEqual(chat.posts, ['Please look at the task list.']);
  } finally {
    await chat.close();
  }
});

test('a chat that answers with an error gets the reminder once', async () => {
  const chat = await startChat({ status: 500 });
  process.env.CHAT_WEBHOOK_URL = chat.url;
  try {
    await assert.rejects(postOnce('Please look at the task list.'), /answered 500/);
    assert.deepStrictEqual(chat.posts, ['Please look at the task list.']);
  } finally {
    await chat.close();
  }
});

test('an unreachable chat still reports the failure', async () => {
  const chat = await startChat();
  const url = chat.url;
  await chat.close();
  process.env.CHAT_WEBHOOK_URL = url;
  await assert.rejects(postOnce('Please look at the task list.'), (error) => error.cause.code === 'ECONNREFUSED');
});
