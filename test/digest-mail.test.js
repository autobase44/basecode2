const test = require('node:test');
const assert = require('node:assert');
const net = require('node:net');
const { parseHost, parseRecipients, buildMessage, send } = require('../scripts/digest-mail');

/** A minimal SMTP server that records what the script sends it. */
function fakeServer() {
  const received = { commands: [], data: '' };
  const server = net.createServer((socket) => {
    socket.setEncoding('utf8');
    socket.write('220 fake ESMTP\r\n');
    let buffer = '';
    let inData = false;
    socket.on('data', (chunk) => {
      buffer += chunk;
      let index = buffer.indexOf('\r\n');
      while (index !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        index = buffer.indexOf('\r\n');
        if (inData) {
          if (line === '.') {
            inData = false;
            socket.write('250 queued\r\n');
          } else {
            received.data += `${line}\n`;
          }
          continue;
        }
        received.commands.push(line);
        const verb = line.split(' ')[0].toUpperCase();
        if (verb === 'EHLO') socket.write('250-fake\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n');
        else if (verb === 'AUTH') socket.write('235 ok\r\n');
        else if (verb === 'MAIL' || verb === 'RCPT') socket.write('250 ok\r\n');
        else if (verb === 'DATA') { inData = true; socket.write('354 go\r\n'); }
        else if (verb === 'QUIT') { socket.write('221 bye\r\n'); socket.end(); }
        else socket.write('500 unknown\r\n');
      }
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, received, port: server.address().port }));
  });
}

test('MAIL_HOST may carry a port and MAIL_TO a list of addresses', () => {
  assert.deepStrictEqual(parseHost('smtp.example.com'), { host: 'smtp.example.com', port: 587, secure: false });
  assert.deepStrictEqual(parseHost('smtp.example.com:465'), { host: 'smtp.example.com', port: 465, secure: true });
  assert.deepStrictEqual(parseRecipients(' a@b.c , <d@e.f> '), ['a@b.c', 'd@e.f']);
});

test('the message keeps a leading dot on its own line', () => {
  const message = buildMessage({ from: 'me@example.com', to: ['team@example.com'], subject: 's', body: '.hidden' });
  assert.match(message, /\r\n\r\n\.\.hidden\r\n$/);
});

test('the script delivers the digest through SMTP', async () => {
  const { server, received, port } = await fakeServer();
  const body = 'Needs attention:\n- Renew the domain (Dana)';
  try {
    await send({
      host: '127.0.0.1',
      port,
      secure: false,
      user: 'me@example.com',
      password: 'secret',
      from: 'me@example.com',
      to: ['team@example.com'],
      message: buildMessage({ from: 'me@example.com', to: ['team@example.com'], subject: 'Morning digest', body }),
    });
  } finally {
    server.close();
  }
  assert.match(received.data, /^Subject: Morning digest$/m);
  assert.match(received.data, /^Needs attention:$/m);
  assert.match(received.data, /^- Renew the domain \(Dana\)$/m);
  const login = received.commands.find((line) => line.startsWith('AUTH PLAIN '));
  assert.strictEqual(Buffer.from(login.split(' ')[2], 'base64').toString(), '\0me@example.com\0secret');
});
