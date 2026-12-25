const http = require('node:http');
const { createStore, filterTasks } = require('./lib/tasks');
const { renderPage, withFilter } = require('./lib/page');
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

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const filter = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const back = (keep = filter, extra = {}) => { res.writeHead(303, { Location: withFilter('/', keep, extra) }); res.end(); };
  const missing = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      const task = store.add({ title, owner, priority: Number(priority) || 3, due });
      // Drop a filter that would hide the task that was just added.
      return back(filterTasks([task], filter).length ? filter : {});
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action === 'toggle') return store.toggle(id) ? back() : missing();
  if (action === 'delete') return store.remove(id) ? back(filter, { deleted: id }) : missing();
  if (action === 'restore') return store.restore(id) ? back() : missing();
  if (action === 'edit') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      return store.update(id, { title, owner, priority, due }) ? back() : missing();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  if (pathname === '/') {
    const deleted = store.findDeleted(searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { filter, editing: searchParams.get('edit'), deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
