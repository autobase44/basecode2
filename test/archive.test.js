const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

test('the archive page lists finished tasks and can restore one', async (t) => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const archive = await fetch(`${base}/archive`);
  assert.strictEqual(archive.status, 200);
  const archiveHtml = await archive.text();
  assert.match(archiveHtml, /Archived tasks/);
  assert.match(archiveHtml, /Order new chairs/);
  assert.doesNotMatch(archiveHtml, /Renew the domain/);

  const restore = await fetch(`${base}/archive/4/restore`, { method: 'POST', redirect: 'manual' });
  assert.strictEqual(restore.status, 303);
  assert.strictEqual(restore.headers.get('location'), '/archive');

  const home = await (await fetch(`${base}/`)).text();
  assert.match(home, /href="\/archive"/);
  assert.match(home, /<li class="">\s*<form method="post" action="\/tasks\/4\/toggle">/);

  const missing = await fetch(`${base}/archive/99/restore`, { method: 'POST', redirect: 'manual' });
  assert.strictEqual(missing.status, 404);
});
