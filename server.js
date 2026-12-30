const http = require('node:http');
const { DEFAULT_SORT, cleanFilter, createStore, isSort } = require('./lib/tasks');
const { renderPage, withFilter } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are counted from the day the server starts, so they never look stale.
const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(5) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(9) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: inDays(2) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, due: inDays(1), done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

/** The order remembered in this browser's cookie, or the default. */
function savedSort(req) {
  const saved = /(?:^|;\s*)sort=([^;]*)/.exec(req.headers.cookie || '');
  return saved && isSort(saved[1]) ? saved[1] : DEFAULT_SORT;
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
  const filter = () => cleanFilter(store.list(), Object.fromEntries(searchParams));
  const back = () => { res.writeHead(303, { Location: withFilter('/', filter()) }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, due, priority } = await readForm(req);
    try {
      store.add({ title, owner, due, priority: Number(priority) || 3 });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') {
    const picked = searchParams.get('sort');
    if (isSort(picked)) res.setHeader('Set-Cookie', `sort=${picked}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    return send(res, 200, 'text/html', renderPage(store.list(), isSort(picked) ? picked : savedSort(req), filter()));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
