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

// Only same-site paths such as "/?q=rent" are followed after a form post.
const safeBack = (back) => (/^\/(?!\/)/.test(back || '') ? back : '/');

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  const notFound = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (pathname === '/') {
    const view = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '', deleted: store.deleted(searchParams.get('deleted')) };
    return send(res, 200, 'text/html', renderPage(store.list(), view));
  }
  if (req.method !== 'POST') return send(res, 404, 'text/plain', 'Not found');
  const form = await readForm(req);
  const back = safeBack(form.back);
  const fields = { title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due };
  try {
    if (pathname === '/tasks') {
      store.add(fields);
      return redirect(back);
    }
    const [, id, action] = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/) || [];
    if (!action) return send(res, 404, 'text/plain', 'Not found');
    if (action === 'toggle') return store.toggle(id) ? redirect(back) : notFound();
    if (action === 'edit') return store.update(id, fields) ? redirect(back) : notFound();
    if (action === 'restore') return store.restore(id) ? redirect(back) : notFound();
    if (!store.remove(id)) return notFound();
    return redirect(`${back}${back.includes('?') ? '&' : '?'}deleted=${id}`);
  } catch (error) {
    return send(res, 400, 'text/plain', error.message);
  }
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
