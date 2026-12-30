const http = require('node:http');
const { createStore, isSort, isStatus } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are relative to today, so they never go stale.
const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(7) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(-1) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: inDays(4) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true, due: inDays(-1) },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

// The chosen sort and filters live in cookies, so they are still there after a reload.
const COOKIES = { sort: 'task_sort', owner: 'task_owner', status: 'task_status' };
const ACCEPTS = { sort: isSort, owner: () => true, status: isStatus };

function savedView(req) {
  const view = {};
  for (const [key, name] of Object.entries(COOKIES)) {
    const pair = (req.headers.cookie || '').split(/;\s*/).find((entry) => entry.startsWith(`${name}=`));
    if (!pair) continue;
    try {
      const value = decodeURIComponent(pair.slice(name.length + 1));
      if (ACCEPTS[key](value)) view[key] = value;
    } catch { /* A broken cookie counts as no choice. */ }
  }
  return view;
}

function readForm(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(body))));
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const back = () => { res.writeHead(303, { Location: '/' }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') {
    const chosen = Object.keys(COOKIES).filter((key) => searchParams.has(key) && ACCEPTS[key](searchParams.get(key)));
    if (chosen.length) {
      res.setHeader('Set-Cookie', chosen.map((key) => `${COOKIES[key]}=${encodeURIComponent(searchParams.get(key))}; Path=/; Max-Age=31536000; SameSite=Lax`));
      return back();
    }
    return send(res, 200, 'text/html', renderPage(store.list(), savedView(req)));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
