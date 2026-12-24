const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, formatUptime } = require('../server.js');

let server;
let base;

before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const get = (path) => fetch(base + path);

function navLinks(html) {
  const nav = html.match(/<nav[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(nav, 'page has a nav element');
  return [...nav[1].matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g)].map((m) => ({
    href: m[1],
    active: m[2].includes('aria-current="page"'),
    label: m[3],
  }));
}

test('home page still shows the e2e marker', async () => {
  const res = await get('/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const html = await res.text();
  assert.match(html, /data-testid="e2e-marker"/);
  assert.match(html, /Base Code E2E/);
});

test('nav bar links all pages and marks the current one', async () => {
  const expected = [
    ['/', 'Home'],
    ['/about', 'About'],
    ['/status', 'Status'],
  ];

  for (const [path, label] of expected) {
    const html = await (await get(path)).text();
    const links = navLinks(html);
    assert.deepEqual(
      links.map((l) => [l.href, l.label]),
      expected,
      `${path} links every page`
    );
    assert.equal(
      links.filter((l) => l.active).length,
      1,
      `${path} marks exactly one current link`
    );
    assert.equal(links.find((l) => l.active).href, path);
    assert.equal(links.find((l) => l.active).label, label);
  }
});

test('about page explains what the site is', async () => {
  const res = await get('/about');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<title>About · Base Code E2E<\/title>/);
  assert.match(html, /<h1>About this site<\/h1>/);
  const copy = html.match(/data-testid="about-copy">([\s\S]*?)<\/p>/);
  assert.ok(copy, 'about page has copy');
  assert.ok(copy[1].length > 80, 'about copy is more than a stub');
  assert.match(copy[1], /test fixture/);
});

test('status page shows a non-empty uptime', async () => {
  const res = await get('/status');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<h1>Server status<\/h1>/);
  const uptime = html.match(/data-testid="uptime">([^<]+)</);
  assert.ok(uptime, 'status page shows an uptime value');
  assert.match(uptime[1].trim(), /^(\d+d )?(\d+h )?(\d+m )?\d+s$/);
  assert.ok(Number(html.match(/data-testid="uptime-ms">(\d+)</)[1]) >= 0);
  assert.match(html, /data-testid="started-at"[^>]*>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC</);
});

test('status page uptime increases between requests', async () => {
  const readMs = async () => {
    const html = await (await get('/status')).text();
    return Number(html.match(/data-testid="uptime-ms">(\d+)</)[1]);
  };

  const first = await readMs();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const second = await readMs();

  assert.ok(second > first, `uptime grew (${first}ms -> ${second}ms)`);
});

test('formatUptime picks the right units', () => {
  assert.equal(formatUptime(0), '0s');
  assert.equal(formatUptime(999), '0s');
  assert.equal(formatUptime(5_000), '5s');
  assert.equal(formatUptime(65_000), '1m 5s');
  assert.equal(formatUptime(3_600_000), '1h 0m 0s');
  assert.equal(formatUptime(90_061_000), '1d 1h 1m 1s');
});

test('health endpoint still returns ok', async () => {
  const res = await get('/health');
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '{"status":"ok"}');
});

test('unknown routes return 404', async () => {
  const res = await get('/no-such-page');
  assert.equal(res.status, 404);
  assert.match(await res.text(), /Page not found/);
});
