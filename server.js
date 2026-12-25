const http = require('node:http');
const { createStore, today } = require('./lib/tasks');
const { renderPage, filterQuery } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromNow = (days) => today(new Date(Date.now() + days * 86400000));

function createServer(store) {
  const send = (res, status, type, body) => {
    res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
    res.end(body);
  };

  const readForm = (req) => new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(body))));
  });

  // Return to the list with the same search and owner filter the action was made from.
  // The `undo` cookie remembers, per browser, the task just deleted so the page can offer to restore it.
  // Any other action clears it, so the offer only follows the delete.
  const back = (res, form, undoId = null) => {
    const params = new URLSearchParams(String(form.back || '').replace(/^\?/, ''));
    const query = filterQuery({ q: params.get('q') || '', owner: params.get('owner') || '' });
    const cookie = undoId ? `undo=${undoId}; Max-Age=300` : 'undo=; Max-Age=0';
    res.writeHead(303, { Location: `/${query}`, 'Set-Cookie': `${cookie}; Path=/; HttpOnly; SameSite=Lax` });
    res.end();
  };

  const undoCookie = (req) => (String(req.headers.cookie || '').match(/(?:^|;\s*)undo=(\d+)/) || [])[1];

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
        if (verb === 'edit') task = store.update(id, { ...form, priority: Number(form.priority) });
        if (verb === 'delete') task = store.remove(id);
        if (verb === 'restore') task = store.restore(id);
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
      if (!task) return send(res, 404, 'text/plain', 'No such task');
      return back(res, form, verb === 'delete' ? task.id : null);
    }
    if (pathname === '/') {
      const filters = { q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '' };
      const undoId = undoCookie(req);
      return send(res, 200, 'text/html', renderPage(store.list(), { filters, deleted: undoId ? store.deleted(undoId) : null }));
    }
    return send(res, 404, 'text/plain', 'Not found');
  });
}

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(3) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(-2) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true, due: daysFromNow(-5) },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
]);
const server = createServer(store);

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, createServer };
