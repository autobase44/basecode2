const http = require('node:http');
const { createStore, todayISO } = require('./lib/tasks');
const { renderPage, viewQuery } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

/** A date `days` from today, so the sample tasks always include an overdue one. */
const inDays = (days) => todayISO(new Date(Date.now() + days * 86400000));

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: inDays(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: inDays(3) },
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

/** Keep only the search and owner filter from a query string. */
const viewFrom = (params) => ({ q: params.get('q') || '', owner: params.get('owner') || '' });

/** Redirect to the view the form came from (its hidden `back` field), adding any extra params. */
function redirect(res, form, extra = {}) {
  const params = new URLSearchParams(viewQuery(viewFrom(new URLSearchParams(String(form.back || '')))));
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: `/${query ? `?${query}` : ''}` });
  res.end();
}

const TASK_ACTION = /^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/;

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const form = await readForm(req);
    try {
      store.add({ title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return redirect(res, form);
  }
  const action = req.method === 'POST' && pathname.match(TASK_ACTION);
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
    return redirect(res, form, verb === 'delete' ? { deleted: task.id } : {});
  }
  if (pathname === '/') {
    const deleted = searchParams.get('deleted') ? store.removed(searchParams.get('deleted')) : null;
    return send(res, 200, 'text/html', renderPage(store.list(), { ...viewFrom(searchParams), deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
