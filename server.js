const http = require('node:http');
const { DEFAULT_SORT, DEFAULT_STATUS, createStore, filterTasks, findOwner, isSort, isStatus } = require('./lib/tasks');
const { filterQuery, renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(7) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(2) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: inDays(4) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, due: inDays(1), done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1, due: inDays(30) },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

const YEAR_IN_SECONDS = 365 * 24 * 60 * 60;
const savedSort = (req) => (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/)?.[1];

/** The filters in the address. Unknown values are ignored. */
function readFilters(searchParams) {
  const status = searchParams.get('status');
  return {
    status: isStatus(status) ? status : DEFAULT_STATUS,
    owner: searchParams.has('owner') ? findOwner(store.list(), searchParams.get('owner')) : undefined,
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
  const filters = readFilters(searchParams);
  const back = (kept = filters) => { res.writeHead(303, { Location: `/${filterQuery(kept)}` }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    let task;
    try {
      task = store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    // Filters that would hide the new task are dropped, so it never seems lost.
    return back(filterTasks([task], filters).length ? filters : {});
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') {
    const chosen = searchParams.get('sort');
    if (isSort(chosen)) res.setHeader('Set-Cookie', `sort=${chosen}; Path=/; Max-Age=${YEAR_IN_SECONDS}; SameSite=Lax; HttpOnly`);
    const sort = [chosen, savedSort(req)].find(isSort) || DEFAULT_SORT;
    return send(res, 200, 'text/html', renderPage(store.list(), sort, filters));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
