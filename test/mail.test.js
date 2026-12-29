const test = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { buildMessage, parseHost, sendMail } = require('../lib/mail');

const decodeBody = (message) => {
  const [headers, ...rest] = message.split('\r\n\r\n');
  return { headers, body: Buffer.from(rest.join('\r\n\r\n').trim(), 'base64').toString('utf8') };
};
const decodeBase64 = (text) => Buffer.from(text, 'base64').toString('utf8');

/** A stand-in mail server that accepts one message; authModes is what it advertises. */
async function startFakeServer(authModes = 'PLAIN LOGIN') {
  const received = { messages: [], auth: [], credentials: [], commands: [] };
  const server = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let data = '';
    let loginStep = 0;
    socket.write('220 fake ESMTP\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let index = buffer.indexOf('\r\n');
      while (index !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        index = buffer.indexOf('\r\n');
        if (inData) {
          if (line === '.') {
            inData = false;
            received.messages.push(data);
            data = '';
            socket.write('250 queued\r\n');
          } else {
            data += `${line}\r\n`;
          }
          continue;
        }
        received.commands.push(line);
        if (loginStep === 1) {
          received.credentials.push(line);
          loginStep = 2;
          socket.write('334 UGFzc3dvcmQ6\r\n');
          continue;
        }
        if (loginStep === 2) {
          received.credentials.push(line);
          loginStep = 0;
          const known = line === Buffer.from('digest-pass').toString('base64');
          socket.write(known ? '235 signed in\r\n' : '535 wrong password\r\n');
          continue;
        }
        const verb = line.slice(0, 4).toUpperCase();
        if (verb === 'EHLO') socket.write(`250-fake\r\n250 AUTH ${authModes}\r\n`);
        else if (verb === 'AUTH') {
          received.auth.push(line);
          if (line.toUpperCase().startsWith('AUTH PLAIN')) {
            received.credentials.push(line.split(' ').pop());
            socket.write('235 signed in\r\n');
          } else {
            loginStep = 1;
            socket.write('334 VXNlcm5hbWU6\r\n');
          }
        } else if (verb === 'MAIL') socket.write('250 sender ok\r\n');
        else if (verb === 'RCPT') socket.write('250 recipient ok\r\n');
        else if (verb === 'DATA') {
          inData = true;
          socket.write('354 send it\r\n');
        } else if (verb === 'QUIT') {
          socket.write('221 bye\r\n');
          socket.end();
        } else socket.write('500 unknown\r\n');
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, received, port: server.address().port };
}

const settings = {
  user: 'digest-user',
  password: 'digest-pass',
  from: 'digest@example.com',
  to: ['team@example.com', 'lead@example.com'],
  subject: 'Morning digest - 2026-12-29',
  body: 'Needs attention:\n- pay rent (Dana)\n',
};

test('MAIL_HOST takes an optional port, and 465 means implicit TLS', () => {
  assert.deepStrictEqual(parseHost('smtp.example.com'), { host: 'smtp.example.com', port: 587, secure: false });
  assert.deepStrictEqual(parseHost('smtp.example.com:2525'), { host: 'smtp.example.com', port: 2525, secure: false });
  assert.deepStrictEqual(parseHost('smtp.example.com:465'), { host: 'smtp.example.com', port: 465, secure: true });
});

test('the message carries the recipients, the subject and the digest as the body', () => {
  const { headers, body } = decodeBody(buildMessage({ ...settings, date: new Date('2026-12-29T07:00:00Z') }));
  assert.match(headers, /^From: digest@example\.com$/m);
  assert.match(headers, /^To: team@example\.com, lead@example\.com$/m);
  assert.match(headers, /^Subject: Morning digest - 2026-12-29$/m);
  assert.match(headers, /^Content-Type: text\/plain; charset=utf-8$/m);
  assert.strictEqual(body, settings.body);
});

test('the mail is delivered with AUTH PLAIN when the server offers it', async () => {
  const { server, received, port } = await startFakeServer('PLAIN LOGIN');
  try {
    await sendMail({ host: '127.0.0.1', port, ...settings });
  } finally {
    server.close();
  }
  assert.match(received.auth[0], /^AUTH PLAIN /);
  assert.strictEqual(decodeBase64(received.credentials[0]), '\u0000digest-user\u0000digest-pass');
  assert.deepStrictEqual(
    received.commands.filter((line) => line.startsWith('RCPT')),
    ['RCPT TO:<team@example.com>', 'RCPT TO:<lead@example.com>'],
  );
  assert.strictEqual(received.messages.length, 1);
  assert.strictEqual(decodeBody(received.messages[0]).body, settings.body);
});

test('the mail is delivered with AUTH LOGIN when the server offers only that', async () => {
  const { server, received, port } = await startFakeServer('LOGIN');
  try {
    await sendMail({ host: '127.0.0.1', port, ...settings });
  } finally {
    server.close();
  }
  assert.deepStrictEqual(received.credentials.map(decodeBase64), ['digest-user', 'digest-pass']);
  assert.strictEqual(decodeBody(received.messages[0]).body, settings.body);
});

test('a refused sign-in stops the script with the server answer', async () => {
  const { server, port } = await startFakeServer('LOGIN');
  try {
    await assert.rejects(
      sendMail({ host: '127.0.0.1', port, ...settings, password: 'wrong-pass' }),
      /refused the password: 535 wrong password/,
    );
  } finally {
    server.close();
  }
});

test('the command names the missing MAIL_* variables and sends nothing', () => {
  const result = spawnSync(process.execPath, ['scripts/digest-mail.js'], {
    cwd: path.join(__dirname, '..'),
    env: { PATH: process.env.PATH },
    encoding: 'utf8',
  });
  assert.strictEqual(result.status, 1);
  assert.match(result.stderr, /Missing MAIL_HOST, MAIL_USER, MAIL_PASSWORD, MAIL_TO/);
});
