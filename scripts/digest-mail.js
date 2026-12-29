#!/usr/bin/env node
// Mails the morning digest through the team's mail server.
// No dependencies: it speaks SMTP itself over node:net / node:tls.
const net = require('node:net');
const os = require('node:os');
const tls = require('node:tls');
const { createStore } = require('../lib/tasks');
const { SEED_TASKS } = require('../lib/seed');
const { digest } = require('../lib/digest');

const REQUIRED = ['MAIL_HOST', 'MAIL_USER', 'MAIL_PASSWORD', 'MAIL_TO'];

/** MAIL_HOST is a bare host (port 587, STARTTLS) or host:port; port 465 means TLS from the start. */
function parseHost(value) {
  const text = String(value || '').trim();
  const withPort = /^(.*):(\d+)$/.exec(text);
  const host = (withPort ? withPort[1] : text).trim();
  if (!host) throw new Error('MAIL_HOST is empty');
  const port = withPort ? Number(withPort[2]) : 587;
  return { host, port, secure: port === 465 };
}

const bareAddress = (value) => {
  const match = /<([^>]+)>/.exec(String(value || ''));
  return (match ? match[1] : String(value || '')).trim();
};

/** MAIL_TO lists one or more addresses, separated by commas. */
function parseRecipients(value) {
  return String(value || '')
    .split(',')
    .map(bareAddress)
    .filter(Boolean);
}

function buildMessage({ from, to, subject, body, date = new Date() }) {
  const domain = from.split('@')[1] || 'localhost';
  const headers = [
    `From: ${from}`,
    `To: ${to.join(', ')}`,
    `Subject: ${subject}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: <${date.getTime()}.${Math.random().toString(36).slice(2)}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
  ];
  // A line starting with a dot would end the message early.
  const lines = String(body).split('\n').map((line) => (line.startsWith('.') ? `.${line}` : line));
  return `${headers.join('\r\n')}\r\n\r\n${lines.join('\r\n')}\r\n`;
}

function openSocket({ host, port, secure }) {
  return new Promise((resolve, reject) => {
    const socket = secure ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
    const onError = (error) => { socket.destroy(); reject(error); };
    socket.once('error', onError);
    socket.once(secure ? 'secureConnect' : 'connect', () => {
      socket.removeListener('error', onError);
      resolve(socket);
    });
  });
}

function upgradeSocket(socket, host) {
  return new Promise((resolve, reject) => {
    const secured = tls.connect({ socket, servername: host });
    const onError = (error) => reject(error);
    secured.once('error', onError);
    secured.once('secureConnect', () => {
      secured.removeListener('error', onError);
      resolve(secured);
    });
  });
}

/** Reads numbered SMTP replies (multi-line included) from a socket. */
function createSession(socket) {
  let current = socket;
  let buffer = '';
  let partial = null;
  let failure = null;
  const waiting = [];
  const replies = [];

  const fail = (error) => {
    if (failure) return;
    failure = error;
    while (waiting.length) waiting.shift().reject(error);
  };

  function onData(chunk) {
    buffer += chunk;
    let index = buffer.indexOf('\n');
    while (index !== -1) {
      const line = buffer.slice(0, index).replace(/\r$/, '');
      buffer = buffer.slice(index + 1);
      index = buffer.indexOf('\n');
      const match = /^(\d{3})([ -])(.*)$/.exec(line);
      if (!match) {
        if (partial) partial.lines.push(line);
        continue;
      }
      partial = partial || { code: 0, lines: [] };
      partial.code = Number(match[1]);
      partial.lines.push(match[3]);
      if (match[2] === ' ') {
        const reply = partial;
        partial = null;
        const next = waiting.shift();
        if (next) next.resolve(reply);
        else replies.push(reply);
      }
    }
  }

  const onError = (error) => fail(error);
  const onClose = () => fail(new Error('The mail server closed the connection'));

  const session = {
    get socket() { return current; },
    attach(next) {
      current.removeListener('data', onData);
      current.removeListener('error', onError);
      current.removeListener('close', onClose);
      current = next;
      current.setEncoding('utf8');
      current.on('data', onData);
      current.on('error', onError);
      current.on('close', onClose);
    },
    read() {
      if (replies.length) return Promise.resolve(replies.shift());
      if (failure) return Promise.reject(failure);
      return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
    },
    command(line) {
      current.write(`${line}\r\n`);
      return session.read();
    },
    write(text) { current.write(text); },
    end() { current.end(); },
  };

  session.attach(socket);
  return session;
}

function expectReply(reply, codes, step) {
  const wanted = Array.isArray(codes) ? codes : [codes];
  if (!wanted.includes(reply.code)) {
    throw new Error(`The mail server refused ${step}: ${reply.code} ${reply.lines.join(' ')}`.trim());
  }
  return reply;
}

const capabilitiesOf = (reply) => reply.lines.map((line) => line.toUpperCase());

function authMechanisms(capabilities) {
  const line = capabilities.find((entry) => entry.startsWith('AUTH'));
  return line ? line.split(/\s+/).slice(1) : [];
}

async function send({ host, port, secure, user, password, from, to, message }) {
  const session = createSession(await openSocket({ host, port, secure }));
  const helo = os.hostname() || 'localhost';
  try {
    expectReply(await session.read(), 220, 'the greeting');
    let capabilities = capabilitiesOf(expectReply(await session.command(`EHLO ${helo}`), 250, 'EHLO'));
    if (!secure && capabilities.includes('STARTTLS')) {
      expectReply(await session.command('STARTTLS'), 220, 'STARTTLS');
      session.attach(await upgradeSocket(session.socket, host));
      capabilities = capabilitiesOf(expectReply(await session.command(`EHLO ${helo}`), 250, 'EHLO'));
    }
    if (user) {
      const mechanisms = authMechanisms(capabilities);
      if (mechanisms.includes('PLAIN')) {
        const token = Buffer.from(`\0${user}\0${password}`).toString('base64');
        expectReply(await session.command(`AUTH PLAIN ${token}`), 235, 'the login');
      } else if (mechanisms.includes('LOGIN')) {
        expectReply(await session.command('AUTH LOGIN'), 334, 'the login');
        expectReply(await session.command(Buffer.from(user).toString('base64')), 334, 'the username');
        expectReply(await session.command(Buffer.from(password).toString('base64')), 235, 'the password');
      } else {
        throw new Error('The mail server offers no AUTH PLAIN or AUTH LOGIN.');
      }
    }
    expectReply(await session.command(`MAIL FROM:<${from}>`), 250, 'the sender');
    for (const recipient of to) {
      expectReply(await session.command(`RCPT TO:<${recipient}>`), [250, 251], `the recipient ${recipient}`);
    }
    expectReply(await session.command('DATA'), 354, 'the message body');
    session.write(`${message}.\r\n`);
    expectReply(await session.read(), 250, 'the message body');
    await session.command('QUIT').catch(() => {});
  } finally {
    session.end();
  }
}

async function main() {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) {
    console.error(`Missing ${missing.join(', ')} in the environment.`);
    process.exitCode = 1;
    return;
  }
  const { host, port, secure } = parseHost(process.env.MAIL_HOST);
  const from = bareAddress(process.env.MAIL_USER);
  const to = parseRecipients(process.env.MAIL_TO);
  if (!from || !to.length) {
    console.error('MAIL_USER and MAIL_TO need email addresses.');
    process.exitCode = 1;
    return;
  }
  // Tasks live in memory inside the running server, so the script cannot see the
  // list the app has changed: it mails the digest of the starting task list.
  const body = digest(createStore(SEED_TASKS).list());
  const subject = `Morning digest - ${new Date().toISOString().slice(0, 10)}`;
  await send({
    host,
    port,
    secure,
    user: from,
    password: process.env.MAIL_PASSWORD,
    from,
    to,
    message: buildMessage({ from, to, subject, body }),
  });
  console.log(`Digest mailed to ${to.join(', ')}.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { parseHost, parseRecipients, buildMessage, send, main };
