const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage, viewUrl } = require('./lib/page');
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

/** What each POST /tasks/:id/<action> does. Each returns the task, or null when there is no such task. */
const actions = {
  toggle: (id) => store.toggle(id),
  edit: (id, { title, owner, priority, due }) => store.update(id, { title, owner, priority, due }),
  delete: (id) => store.remove(id),
  restore: (id) => store.restore(id),
};

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const view = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return redirect('/');
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action) {
    const form = await readForm(req);
    let task;
    try {
      task = actions[action](id, form);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return redirect(viewUrl('/', view, action === 'delete' ? { deleted: id } : {}));
  }
  if (pathname === '/') {
    const removed = store.removed(searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...view, edit: searchParams.get('edit'), removed }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
