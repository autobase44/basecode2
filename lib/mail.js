// A small SMTP client: enough to hand one plain-text message to a mail server.
const net = require('node:net');
const tls = require('node:tls');

const CRLF = '\r\n';
const REPLY_TIMEOUT_MS = 20000;

/** MAIL_HOST is "smtp.example.com" or "smtp.example.com:587"; port 465 means implicit TLS. */
function parseHost(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(.+):(\d+)$/);
  if (!match) return { host: text, port: 587, secure: false };
  return { host: match[1], port: Number(match[2]), secure: Number(match[2]) === 465 };
}

function wrapBase64(text) {
  return text.replace(/(.{76})/g, `$1${CRLF}`);
}

/** The message as SMTP wants it: CRLF line endings, ending with a CRLF. */
function buildMessage({ from, to, subject, body, date = new Date() }) {
  const recipients = Array.isArray(to) ? to : [to];
  const headers = [
    `From: ${from}`,
    `To: ${recipients.join(', ')}`,
    `Subject: ${subject}`,
    `Date: ${date.toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
  ];
  const encoded = wrapBase64(Buffer.from(String(body), 'utf8').toString('base64'));
  return `${headers.join(CRLF)}${CRLF}${CRLF}${encoded}${CRLF}`;
}

function createReader(socket) {
  let buffer = '';
  const lines = [];
  let waiter = null;
  let failure = null;

  const settle = () => {
    if (!waiter) return;
    if (failure) {
      const current = waiter;
      waiter = null;
      current.reject(failure);
      return;
    }
    if (lines.length) {
      const current = waiter;
      waiter = null;
      current.resolve(lines.shift());
    }
  };

  const onData = (chunk) => {
    buffer += chunk.toString('utf8');
    let index = buffer.indexOf(CRLF);
    while (index !== -1) {
      lines.push(buffer.slice(0, index));
      buffer = buffer.slice(index + CRLF.length);
      index = buffer.indexOf(CRLF);
    }
    settle();
  };
  const onFailure = (error) => {
    failure = failure || error;
    settle();
  };
  const onClose = () => onFailure(new Error('The mail server closed the connection'));
  const onTimeout = () => onFailure(new Error('The mail server did not answer in time'));

  socket.on('data', onData);
  socket.on('error', onFailure);
  socket.on('close', onClose);
  socket.setTimeout(REPLY_TIMEOUT_MS, onTimeout);

  return {
    nextLine() {
      return new Promise((resolve, reject) => {
        waiter = { resolve, reject };
        settle();
      });
    },
    detach() {
      socket.off('data', onData);
      socket.off('error', onFailure);
      socket.off('close', onClose);
      socket.setTimeout(0);
    },
  };
}

/** One reply, including the continuation lines of a multi-line reply. */
async function readReply(reader) {
  const lines = [];
  let line;
  do {
    line = await reader.nextLine();
    lines.push(line);
  } while (!/^\d{3} /.test(line));
  return { code: Number(line.slice(0, 3)), lines };
}

/**
 * Hands one message to the mail server at host:port, signing in with user/password.
 * Uses STARTTLS when the server offers it, and implicit TLS on port 465.
 */
async function sendMail({
  host, port, secure = false, user, password, from, to, subject, body, date = new Date(),
}) {
  if (!host) throw new Error('A mail host is required');
  if (!user || !password) throw new Error('A mail user and password are required');
  const recipients = (Array.isArray(to) ? to : String(to || '').split(','))
    .map((entry) => String(entry).trim())
    .filter(Boolean);
  if (!recipients.length) throw new Error('At least one recipient is required');

  let socket = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
  let reader = createReader(socket);

  const talk = async (text) => {
    if (text !== null) socket.write(`${text}${CRLF}`);
    return readReply(reader);
  };
  const expect = (reply, codes, action) => {
    if (!codes.includes(reply.code)) {
      throw new Error(`The mail server refused ${action}: ${reply.lines.join(' ')}`);
    }
    return reply;
  };

  try {
    expect(await talk(null), [220], 'the connection');

    let greeting = await talk('EHLO localhost');
    if (greeting.code !== 250) greeting = expect(await talk('HELO localhost'), [250], 'the greeting');
    let capabilities = greeting.lines.join('\n');

    if (!secure && /STARTTLS/i.test(capabilities)) {
      expect(await talk('STARTTLS'), [220], 'STARTTLS');
      reader.detach();
      socket = tls.connect({ socket, servername: host });
      reader = createReader(socket);
      greeting = expect(await talk('EHLO localhost'), [250], 'the greeting after STARTTLS');
      capabilities = greeting.lines.join('\n');
    }

    const authLine = capabilities.split('\n').find((line) => /AUTH/i.test(line)) || '';
    if (/PLAIN/i.test(authLine)) {
      const token = Buffer.from(`\u0000${user}\u0000${password}`, 'utf8').toString('base64');
      expect(await talk(`AUTH PLAIN ${token}`), [235], 'the sign-in');
    } else {
      expect(await talk('AUTH LOGIN'), [334], 'the sign-in');
      expect(await talk(Buffer.from(user, 'utf8').toString('base64')), [334], 'the user name');
      expect(await talk(Buffer.from(password, 'utf8').toString('base64')), [235], 'the password');
    }

    expect(await talk(`MAIL FROM:<${from}>`), [250], 'the sender');
    for (const recipient of recipients) {
      expect(await talk(`RCPT TO:<${recipient}>`), [250, 251], 'the recipient');
    }
    expect(await talk('DATA'), [354], 'the message');
    socket.write(`${buildMessage({ from, to: recipients, subject, body, date })}.${CRLF}`);
    expect(await talk(null), [250], 'the message');
    await talk('QUIT').catch(() => {});

    return { recipients };
  } finally {
    socket.destroy();
  }
}

module.exports = { buildMessage, parseHost, sendMail };
