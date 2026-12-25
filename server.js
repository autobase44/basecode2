const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are relative to today, so the sample list always has one overdue task.
const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(3) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(-2) },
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
  const view = { q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '' };
  // Redirect home, keeping the search and owner filter the action was made from.
  const back = (extra = {}) => {
    const params = new URLSearchParams(Object.entries({ ...view, ...extra }).filter(([, value]) => value));
    const query = params.toString();
    res.writeHead(303, { Location: query ? `/?${query}` : '/' });
    res.end();
  };
  const missing = () => send(res, 404, 'text/plain', 'No such task');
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
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, verb] = action;
    if (verb === 'toggle') return store.toggle(id) ? back() : missing();
    if (verb === 'delete') return store.remove(id) ? back({ deleted: id }) : missing();
    if (verb === 'restore') return store.restore(id) ? back() : missing();
    const { title, owner, priority, due } = await readForm(req);
    try {
      if (!store.update(id, { title, owner, due, priority: Number(priority) || 3 })) return missing();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  if (pathname === '/') {
    const deleted = store.deleted(url.searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...view, deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
