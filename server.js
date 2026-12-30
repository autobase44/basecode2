const http = require('node:http');
const { createStore, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(6) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(-2) },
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
const isStatus = (value) => Object.hasOwn(STATUS_LABELS, value);

const cookie = (name, value) => `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`;

function readCookie(req, name) {
  const pair = (req.headers.cookie || '').split(/;\s*/).find((entry) => entry.startsWith(`${name}=`));
  try {
    return decodeURIComponent(pair ? pair.slice(name.length + 1) : '');
  } catch {
    return '';
  }
}

/** The sort and filters this browser chose last, kept in cookies. */
function savedView(req) {
  const sort = readCookie(req, 'sort');
  const status = readCookie(req, 'filter_status');
  return {
    sort: isSort(sort) ? sort : DEFAULT_SORT,
    status: isStatus(status) ? status : 'all',
    owner: readCookie(req, 'filter_owner'),
  };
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
    res.setHeader('Set-Cookie', cookie('sort', by));
    return back();
  }
  if (req.method === 'POST' && pathname === '/filter') {
    const { owner = '', status = 'all' } = await readForm(req);
    if (!isStatus(status)) return send(res, 400, 'text/plain', 'Unknown status');
    res.setHeader('Set-Cookie', [cookie('filter_owner', owner), cookie('filter_status', status)]);
    return back();
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') return send(res, 200, 'text/html', renderPage(store.list(), savedView(req)));
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
