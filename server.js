const http = require('node:http');
const { createStore, today } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromToday = (days) => today(new Date(Date.now() + days * 86400000));

const sampleTasks = () => [
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromToday(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromToday(1) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: daysFromToday(7) },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
];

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

/** Keeps only the list's own filters from a form's `return` field, plus any extra params. */
function backTo(ret, extra = {}) {
  const from = new URLSearchParams(ret || '');
  const params = new URLSearchParams();
  ['q', 'owner'].forEach((key) => { if (from.get(key)) params.set(key, from.get(key)); });
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  return query ? `/?${query}` : '/';
}

function createServer(store = createStore(sampleTasks()), { now = today } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const { pathname } = url;
    const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
    const notFound = () => send(res, 404, 'text/plain', 'No such task');
    if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
    if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list(), now()));
    if (pathname === '/') {
      const params = url.searchParams;
      return send(res, 200, 'text/html', renderPage(store.list(), {
        q: params.get('q') || '', owner: params.get('owner') || '', deleted: store.getDeleted(params.get('deleted')), now: now(),
      }));
    }
    if (req.method !== 'POST') return send(res, 404, 'text/plain', 'Not found');
    const form = await readForm(req);
    try {
      if (pathname === '/tasks') {
        store.add({ title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
        return redirect(backTo(form.return));
      }
      const [, id, action] = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/) || [];
      if (action === 'toggle') return store.toggle(id) ? redirect(backTo(form.return)) : notFound();
      if (action === 'edit') {
        const updated = store.update(id, { title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
        return updated ? redirect(backTo(form.return)) : notFound();
      }
      if (action === 'delete') return store.remove(id) ? redirect(backTo(form.return, { deleted: id })) : notFound();
      if (action === 'restore') return store.restore(id) ? redirect(backTo(form.return)) : notFound();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return send(res, 404, 'text/plain', 'Not found');
  });
}

const server = createServer();

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, createServer };
