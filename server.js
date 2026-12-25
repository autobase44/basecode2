const http = require('node:http');
const { createStore, today } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are relative to the day the server starts, so one sample is always overdue.
const daysFromNow = (days) => today(new Date(Date.now() + days * 86400000));

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, dueDate: daysFromNow(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, dueDate: daysFromNow(3) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true, dueDate: daysFromNow(-5) },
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

/** Redirects to the list, keeping the search and owner filter the form was sent from. */
function back(req, res, extra = {}) {
  const params = new URLSearchParams();
  try {
    const from = new URL(req.headers.referer);
    if (from.pathname === '/') ['q', 'owner'].forEach((key) => from.searchParams.get(key) && params.set(key, from.searchParams.get(key)));
  } catch { /* no usable referer: go to the plain list */ }
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: `/${query ? `?${query}` : ''}` });
  res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  const notFound = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, dueDate } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, dueDate });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back(req, res);
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, verb] = action;
    if (verb === 'toggle') return store.toggle(id) ? back(req, res) : notFound();
    if (verb === 'delete') return store.remove(id) ? back(req, res, { undo: id }) : notFound();
    if (verb === 'restore') return store.restore(id) ? back(req, res) : notFound();
    const { title, owner, priority, dueDate } = await readForm(req);
    try {
      return store.update(id, { title, owner, priority: Number(priority) || 3, dueDate }) ? back(req, res) : notFound();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  if (pathname === '/') {
    const undoId = url.searchParams.get('undo');
    const undo = undoId ? store.deletedTask(undoId) : null;
    return send(res, 200, 'text/html', renderPage(store.list(), {
      q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '', undo,
    }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
