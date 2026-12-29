#!/usr/bin/env node
// Mails the morning digest through the team's mail server.
// Needs MAIL_HOST, MAIL_USER, MAIL_PASSWORD and MAIL_TO in the environment.
const { parseHost, sendMail } = require('../lib/mail');

const REQUIRED = ['MAIL_HOST', 'MAIL_USER', 'MAIL_PASSWORD', 'MAIL_TO'];

async function readDigest() {
  const url = process.env.DIGEST_URL || `http://127.0.0.1:${process.env.PORT || 3000}/digest`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No digest at ${url} (${response.status})`);
  return (await response.text()).trim();
}

async function main() {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing ${missing.join(', ')} in the environment`);

  const to = process.env.MAIL_TO.split(',').map((entry) => entry.trim()).filter(Boolean);
  const body = await readDigest();
  const { host, port, secure } = parseHost(process.env.MAIL_HOST);

  await sendMail({
    host,
    port,
    secure,
    user: process.env.MAIL_USER,
    password: process.env.MAIL_PASSWORD,
    from: process.env.MAIL_USER,
    to,
    subject: `Morning digest - ${new Date().toISOString().slice(0, 10)}`,
    body: `${body}\n`,
  });

  console.log(`Mailed the digest to ${to.join(', ')}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
