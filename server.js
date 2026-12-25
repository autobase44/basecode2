const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5 },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4 },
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

/** Where to return after a form post: the list view (with its filters) the form came from. */
function backTo(back, extra = {}) {
  const url = new URL(typeof back === 'string' && /^\/(\?|$)/.test(back) ? back : '/', 'http://localhost');
  Object.entries(extra).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.pathname + url.search;
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST') {
    const form = await readForm(req);
    const notFound = () => send(res, 404, 'text/plain', 'No such task');
    try {
      if (pathname === '/tasks') {
        store.add({ title: form.title, owner: form.owner, due: form.due, priority: Number(form.priority) || 3 });
        return redirect(backTo(form.back));
      }
      const [, id, action] = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/) || [];
      if (action === 'toggle') return store.toggle(id) ? redirect(backTo(form.back)) : notFound();
      if (action === 'edit') {
        const fields = { title: form.title, owner: form.owner, due: form.due, priority: Number(form.priority) };
        return store.update(id, fields) ? redirect(backTo(form.back)) : notFound();
      }
      if (action === 'delete') return store.remove(id) ? redirect(backTo(form.back, { deleted: id })) : notFound();
      if (action === 'restore') return store.restore(id) ? redirect(backTo(form.back)) : notFound();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  if (pathname === '/') {
    const view = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '', deleted: store.deleted(searchParams.get('deleted')) };
    return send(res, 200, 'text/html', renderPage(store.list(), view));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, store };
