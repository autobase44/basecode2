const http = require('node:http');
const { createStore, filterTasks } = require('./lib/tasks');
const { query, renderPage } = require('./lib/page');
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
  const filters = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const back = (values = filters) => { res.writeHead(303, { Location: `/${query(values)}` }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, dueDate } = await readForm(req);
    try {
      const task = store.add({ title, owner, priority: Number(priority) || 3, dueDate });
      // Drop filters that would hide the task just added.
      return back(filterTasks([task], filters).length ? filters : {});
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action) {
    let task;
    try {
      if (action === 'toggle') task = store.toggle(id);
      if (action === 'edit') task = store.update(id, await readForm(req));
      if (action === 'delete') task = store.remove(id);
      if (action === 'restore') task = store.restore(id);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return back(action === 'delete' ? { ...filters, deleted: task.id } : filters);
  }
  if (pathname === '/') {
    return send(res, 200, 'text/html', renderPage(store.list(), {
      ...filters,
      editId: Number(searchParams.get('edit')),
      deletedTask: store.findDeleted(searchParams.get('deleted')),
    }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
