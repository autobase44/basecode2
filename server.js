const http = require('node:http');

const PORT = Number(process.env.PORT) || 3000;

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Base Code E2E</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; min-height: 100vh; display: grid; grid-template-rows: 1fr auto; place-items: center; background: #f6f6f4; color: #1a1a1a; }
    main { text-align: center; }
    footer { justify-self: stretch; background: #1a1a1a; color: #f6f6f4; padding: 2rem 1rem; text-align: center; font-size: 1.25rem; letter-spacing: 0.3em; }
  </style>
</head>
<body>
  <main>
    <h1 data-testid="e2e-marker">Base Code E2E</h1>
    <p>Test fixture for Base44 Base Code end-to-end tests.</p>
  </main>
  <footer data-testid="site-footer">Acme Test</footer>
</body>
</html>`;

http
  .createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"status":"ok"}');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page);
  })
  .listen(PORT, () => console.log(`Listening on ${PORT}`)); // no host: binds :: (IPv4+IPv6) so a `localhost` healthcheck works
