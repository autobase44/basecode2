const http = require('node:http');
const { createStore, SORT_LABELS, DEFAULT_SORT } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(6) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(1) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1, due: daysFromNow(30) },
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

const isSort = (value) => Object.hasOwn(SORT_LABELS, value);

/** The sort this browser chose last, kept in a cookie. */
function savedSort(req) {
  const value = /(?:^|;\s*)sort=([^;]*)/.exec(req.headers.cookie || '')?.[1];
  return isSort(value) ? value : DEFAULT_SORT;
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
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
  if (req.method === 'POST' && pathname === '/sort') {
    const { by } = await readForm(req);
    if (!isSort(by)) return send(res, 400, 'text/plain', 'Unknown sort');
    res.setHeader('Set-Cookie', `sort=${by}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    return back();
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') return send(res, 200, 'text/html', renderPage(store.list(), savedSort(req)));
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
