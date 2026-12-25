const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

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

/** Sends the browser back to the list, keeping its search and owner filter. */
function back(res, form, extra = {}) {
  const params = new URLSearchParams();
  if (form.filter_q) params.set('q', form.filter_q);
  if (form.filter_owner) params.set('owner', form.filter_owner);
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: query ? `/?${query}` : '/' });
  res.end();
}

function createServer(store) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const { pathname } = url;
    if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
    if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
    if (req.method === 'POST' && pathname === '/tasks') {
      const form = await readForm(req);
      try {
        store.add({ title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
      return back(res, form);
    }
    const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
    if (action) {
      const [, id, verb] = action;
      const form = await readForm(req);
      let task;
      try {
        if (verb === 'toggle') task = store.toggle(id);
        if (verb === 'edit') task = store.update(id, { title: form.title, owner: form.owner, priority: Number(form.priority), due: form.due });
        if (verb === 'delete') task = store.remove(id);
        if (verb === 'restore') task = store.restore(id);
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
      if (!task) return send(res, 404, 'text/plain', 'No such task');
      return back(res, form, verb === 'delete' ? { undo: task.id } : {});
    }
    if (pathname === '/') {
      const get = (key) => url.searchParams.get(key) || '';
      return send(res, 200, 'text/html', renderPage(store.list(), {
        q: get('q'), owner: get('owner'), undoTask: get('undo') ? store.deleted(get('undo')) : null,
      }));
    }
    return send(res, 404, 'text/plain', 'Not found');
  });
}

const server = createServer(createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5 },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4 },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]));

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, createServer };
