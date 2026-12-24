const http = require('node:http');

const PORT = Number(process.env.PORT) || 3000;
const STARTED_AT = Date.now();

const NAV = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/status', 'Status'],
];

function nav(current) {
  const links = NAV.map(([href, label]) => {
    const active = href === current ? ' aria-current="page"' : '';
    return `<a href="${href}"${active}>${label}</a>`;
  }).join('');
  return `<nav data-testid="nav">${links}</nav>`;
}

function layout(current, title, body) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Base Code E2E</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: flex; flex-direction: column; background: #f6f6f4; color: #1a1a1a; }
    nav { display: flex; gap: 1.25rem; justify-content: center; padding: 1rem; background: #fff; border-bottom: 1px solid #e2e2de; }
    nav a { color: #1a1a1a; text-decoration: none; font-weight: 500; padding-bottom: 2px; border-bottom: 2px solid transparent; }
    nav a:hover { border-bottom-color: #c9c9c2; }
    nav a[aria-current="page"] { border-bottom-color: #1a1a1a; }
    main { flex: 1; display: grid; place-items: center; padding: 2rem 1.5rem; }
    .inner { text-align: center; max-width: 40rem; }
    p { line-height: 1.55; }
    dl { display: grid; grid-template-columns: auto auto; gap: 0.35rem 1rem; justify-content: center; text-align: left; margin: 1.5rem 0 0; }
    dt { color: #5a5a55; }
    dd { margin: 0; font-variant-numeric: tabular-nums; }
  </style>
</head>
<body>
  ${nav(current)}
  <main>
    <div class="inner">
${body}
    </div>
  </main>
</body>
</html>`;
}

function formatUptime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (days || hours) parts.push(`${hours}h`);
  if (days || hours || minutes) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(' ');
}

const pages = {
  '/': () =>
    layout(
      '/',
      'Home',
      `      <h1 data-testid="e2e-marker">Base Code E2E</h1>
      <p>Test fixture for Base44 Base Code end-to-end tests.</p>`
    ),

  '/about': () =>
    layout(
      '/about',
      'About',
      `      <h1>About this site</h1>
      <p data-testid="about-copy">This is a small, dependency-free web app used as a test fixture for Base44 Base Code end-to-end tests. It exists to give those tests a real page to load: a home page, this page explaining what the site is, and a status page reporting how long the server has been running.</p>
      <p>Everything is served by a single Node.js file with no build step and no external services.</p>`
    ),

  '/status': () => {
    const uptimeMs = Date.now() - STARTED_AT;
    return layout(
      '/status',
      'Status',
      `      <h1>Server status</h1>
      <p data-testid="status-copy">The server has been running for <strong data-testid="uptime">${formatUptime(uptimeMs)}</strong>.</p>
      <dl>
        <dt>Started</dt><dd data-testid="started-at" title="${new Date(STARTED_AT).toISOString()}">${new Date(STARTED_AT).toISOString().slice(0, 19).replace('T', ' ')} UTC</dd>
        <dt>Uptime (ms)</dt><dd data-testid="uptime-ms">${uptimeMs}</dd>
      </dl>`
    );
  },
};

function notFound() {
  return layout(
    '',
    'Not found',
    `      <h1>Page not found</h1>
      <p>No page lives at this address. Try the links above.</p>`
  );
}

function handler(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname;

  if (path === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"status":"ok"}');
    return;
  }

  const render = pages[path];
  if (!render) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(notFound());
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(render());
}

function createServer() {
  return http.createServer(handler);
}

if (require.main === module) {
  createServer().listen(PORT, () => console.log(`Listening on ${PORT}`)); // no host: binds :: (IPv4+IPv6) so a `localhost` healthcheck works
}

module.exports = { createServer, handler, formatUptime, STARTED_AT };
