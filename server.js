const http = require('node:http');

const pkg = require('./package.json');

const PORT = Number(process.env.PORT) || 3000;

function renderPage(version) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Base Code E2E</title>
  <script>
    // Apply the saved theme before first paint so the page never flashes.
    (function () {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (e) {}
      var theme = saved === 'light' || saved === 'dark'
        ? saved
        : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      document.documentElement.dataset.theme = theme;
    })();
  </script>
  <style>
    :root { --bg: #f6f6f4; --fg: #1a1a1a; --muted: #5c5c5c; --border: #d8d8d2; --control: #ffffff; }
    :root[data-theme="dark"] { --bg: #15161a; --fg: #eceef2; --muted: #a3a7b3; --border: #33363d; --control: #22252b; }
    body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--fg); transition: background-color .2s, color .2s; }
    main { text-align: center; }
    .theme-toggle { position: fixed; top: 1rem; right: 1rem; display: inline-flex; align-items: center; gap: .4rem; font: inherit; font-size: .875rem; color: var(--fg); background: var(--control); border: 1px solid var(--border); border-radius: 999px; padding: .4rem .8rem; cursor: pointer; }
    .theme-toggle:hover { border-color: var(--muted); }
    footer { position: fixed; left: 0; right: 0; bottom: 0; padding: .75rem; text-align: center; font-size: .75rem; color: var(--muted); }
  </style>
</head>
<body>
  <button class="theme-toggle" type="button" data-testid="theme-toggle" aria-pressed="false">
    <span data-testid="theme-toggle-icon">🌙</span><span data-testid="theme-toggle-label">Dark</span>
  </button>
  <main>
    <h1 data-testid="e2e-marker">Base Code E2E</h1>
    <p>Test fixture for Base44 Base Code end-to-end tests.</p>
  </main>
  <footer data-testid="app-footer">Base Code E2E <span data-testid="app-version">v${version}</span></footer>
  <script>
    (function () {
      var button = document.querySelector('[data-testid="theme-toggle"]');
      var label = button.querySelector('[data-testid="theme-toggle-label"]');
      var icon = button.querySelector('[data-testid="theme-toggle-icon"]');
      function sync() {
        var dark = document.documentElement.dataset.theme === 'dark';
        button.setAttribute('aria-pressed', String(dark));
        button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
        label.textContent = dark ? 'Light' : 'Dark';
        icon.textContent = dark ? '☀️' : '🌙';
      }
      button.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('theme', next); } catch (e) {}
        sync();
      });
      sync();
    })();
  </script>
</body>
</html>`;
}

function createServer({ version = pkg.version } = {}) {
  return http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"status":"ok"}');
      return;
    }
    if (req.url === '/version') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ version }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderPage(version));
  });
}

module.exports = { createServer, renderPage };

if (require.main === module) {
  createServer().listen(PORT, () => console.log(`Listening on ${PORT}`)); // no host: binds :: (IPv4+IPv6) so a `localhost` healthcheck works
}
