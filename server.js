const http = require('node:http');
const { createStore, todayString } = require('./lib/tasks');
const { renderPage, filterQuery } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromNow = (days) => todayString(new Date(Date.now() + days * 86400000));

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(3) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  const filters = { q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '' };
  const back = (extra = {}) => {
    const params = new URLSearchParams(filterQuery(filters));
    Object.entries(extra).forEach(([key, value]) => params.set(key, value));
    const query = params.toString();
    res.writeHead(303, { Location: `/${query ? `?${query}` : ''}` });
    res.end();
  };
  const notFound = () => send(res, 404, 'text/plain', 'No such task');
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
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, verb] = action;
    if (verb === 'toggle') return store.toggle(id) ? back() : notFound();
    if (verb === 'delete') return store.remove(id) ? back({ deleted: id }) : notFound();
    if (verb === 'restore') return store.restore(id) ? back() : notFound();
    const { title, owner, priority, due } = await readForm(req);
    try {
      return store.update(id, { title, owner, priority: Number(priority) || 3, due }) ? back() : notFound();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  if (pathname === '/') {
    const undo = store.deleted(url.searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...filters, undo }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
