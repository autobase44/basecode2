const http = require('node:http');
const { NO_OWNER, SORTS, STATUSES, createStore } = require('./lib/tasks');
const { filterQuery, renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(7) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(1) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, due: inDays(3), done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1, due: inDays(30) },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

/** The sort picked in the link, or else the one remembered in the cookie. */
function readSort(req, searchParams) {
  const cookie = /(?:^|;\s*)sort=(\w+)/.exec(req.headers.cookie || '');
  return [searchParams.get('sort'), cookie && cookie[1]].find((sort) => Object.hasOwn(SORTS, sort)) || 'priority';
}

/** The filters in the address. Unknown owners and statuses are ignored. */
function readFilters(searchParams) {
  const owner = searchParams.get('owner');
  const status = searchParams.get('status');
  return {
    owner: store.list().some((task) => (task.owner || NO_OWNER) === owner) ? owner : '',
    status: Object.hasOwn(STATUSES, status) ? status : '',
  };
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
  const back = () => { res.writeHead(303, { Location: `/${filterQuery(readFilters(searchParams))}` }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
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
    const sort = readSort(req, searchParams);
    if (searchParams.has('sort')) res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    return send(res, 200, 'text/html', renderPage(store.list(), { sort, ...readFilters(searchParams) }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
