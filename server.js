const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage, filterQuery } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are relative to today, so one sample is always overdue.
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

/** Rebuilds the view's filters from a submitted `back` field, keeping only q and owner. */
const filtersFrom = (query = '') => {
  const params = new URLSearchParams(String(query).replace(/^\?/, ''));
  return { q: params.get('q') || '', owner: params.get('owner') || '' };
};

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  const notFound = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname.startsWith('/tasks')) {
    const form = await readForm(req);
    const back = filterQuery(filtersFrom(form.back));
    const goBack = () => redirect(`/${back}`);
    try {
      if (pathname === '/tasks') {
        store.add({ title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
        return goBack();
      }
      const [, id, action] = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/) || [];
      if (action === 'toggle') return store.toggle(id) ? goBack() : notFound();
      if (action === 'edit') {
        return store.update(id, { title: form.title, owner: form.owner, priority: Number(form.priority), due: form.due }) ? goBack() : notFound();
      }
      if (action === 'delete') {
        if (!store.remove(id)) return notFound();
        return redirect(`/${back ? `${back}&` : '?'}undo=${id}`);
      }
      if (action === 'restore') return store.restore(id) ? goBack() : notFound();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  if (pathname === '/') {
    const deleted = store.deleted(searchParams.get('undo'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...filtersFrom(searchParams.toString()), deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, store };
