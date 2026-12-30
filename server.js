const http = require('node:http');
const { createStore, SORTS, DEFAULT_SORT, STATUSES, filterTasks, ownerSummary } = require('./lib/tasks');
const { renderPage, withFilters } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates count from today, so they never go stale.
const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(7) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(-2) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: inDays(4) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, due: inDays(-1), done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]);

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(body);
};

const isSort = (value) => Object.hasOwn(SORTS, value);

function savedSort(req) {
  const match = /(?:^|;\s*)sort=([^;]*)/.exec(req.headers.cookie || '');
  return match && isSort(match[1]) ? match[1] : DEFAULT_SORT;
}

/** The filters in the address. An unknown owner or status counts as not filtering. */
function readFilters(params) {
  const owner = params.get('owner') || '';
  const status = params.get('status');
  return {
    owner: ownerSummary(store.list()).some(({ key }) => key === owner) ? owner : '',
    status: Object.hasOwn(STATUSES, status) ? status : 'all',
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
  const back = (kept = filters) => { res.writeHead(303, { Location: withFilters('/', kept) }); res.end(); };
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
    // Drop filters that would hide the task just added.
    return back(filterTasks([task], filters).length ? filters : {});
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/') {
    const chosen = searchParams.get('sort');
    // The choice lives in a cookie for a year, so it survives reloads and form posts.
    if (isSort(chosen)) res.setHeader('Set-Cookie', `sort=${chosen}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    return send(res, 200, 'text/html', renderPage(store.list(), { sort: isSort(chosen) ? chosen : savedSort(req), ...filters }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
