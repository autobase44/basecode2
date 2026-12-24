const test = require('node:test');
const assert = require('node:assert/strict');

const pkg = require('../package.json');
const { createServer } = require('../server');

async function withServer(t, run) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /version returns the version from package.json', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/version`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), { version: pkg.version });
  });
});

test('GET / serves the page with the theme toggle and version footer', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    const html = await res.text();
    assert.match(html, /data-testid="e2e-marker">Base Code E2E</);
    assert.match(html, /data-testid="theme-toggle"/);
    assert.match(html, /data-testid="app-version">v\d+\.\d+\.\d+</);
    assert.ok(html.includes(`v${pkg.version}<`));
    assert.match(html, /localStorage\.setItem\('theme'/);
  });
});

test('GET /health still reports ok', async (t) => {
  await withServer(t, async (base) => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });
});
