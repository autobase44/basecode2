const http = require('node:http');
const { DEFAULT_SORT, isSort, createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// The sample tasks are due around the day the server starts.
const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(7) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(2) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: inDays(1) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, due: inDays(-1), done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

function readForm(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(body))));
  });
}

// The chosen order is kept in a cookie, so each browser remembers its own.
function savedSort(req) {
  const value = /(?:^|;\s*)sort=([^;]*)/.exec(req.headers.cookie || '')?.[1];
  return isSort(value) ? value : DEFAULT_SORT;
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
  const sort = searchParams.get('sort');
  if (pathname === '/' && isSort(sort)) {
    res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    return back();
  }
  if (pathname === '/') return send(res, 200, 'text/html', renderPage(store.list(), savedSort(req)));
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
