const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const sampleTasks = () => createStore([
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

/** Back to the list, keeping the search and owner filter the form was posted from. */
function back(req, res, extra = {}) {
  let params = new URLSearchParams();
  try {
    const from = new URL(req.headers.referer || '/', 'http://localhost').searchParams;
    ['q', 'owner'].forEach((key) => from.get(key) && params.set(key, from.get(key)));
  } catch { params = new URLSearchParams(); }
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: query ? `/?${query}` : '/' });
  res.end();
}

function createApp(store = sampleTasks()) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const { pathname } = url;
    if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
    if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
    if (req.method === 'POST' && pathname === '/tasks') {
      const { title, owner, priority, due } = await readForm(req);
      try {
        store.add({ title, owner, due, priority: Number(priority) || 3 });
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
      return back(req, res);
    }
    const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
    if (action) {
      const [, id, verb] = action;
      let task;
      if (verb === 'edit') {
        const { title, owner, priority, due } = await readForm(req);
        try {
          task = store.update(id, { title, owner, due, priority: Number(priority) || 3 });
        } catch (error) {
          return send(res, 400, 'text/plain', error.message);
        }
      } else if (verb === 'delete') task = store.remove(id);
      else if (verb === 'restore') task = store.restore(id);
      else task = store.toggle(id);
      if (!task) return send(res, 404, 'text/plain', 'No such task');
      return back(req, res, verb === 'delete' ? { deleted: task.id } : {});
    }
    if (pathname === '/') {
      const filters = { q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '' };
      const deleted = store.deletedTask(url.searchParams.get('deleted'));
      return send(res, 200, 'text/html', renderPage(store.list(), { ...filters, deleted }));
    }
    return send(res, 404, 'text/plain', 'Not found');
  });
}

const server = createApp();

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, createApp };
