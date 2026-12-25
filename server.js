const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// A date `days` from today, so the sample data always has one overdue and one upcoming task.
const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toLocaleDateString('en-CA');

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(3) },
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

// Redirect to the list, keeping the search and owner filter the form came from.
function redirect(res, back, extra = {}) {
  const params = new URLSearchParams(String(back || '').startsWith('?') ? back : '');
  const kept = new URLSearchParams();
  ['q', 'owner'].forEach((key) => params.get(key) && kept.set(key, params.get(key)));
  Object.entries(extra).forEach(([key, value]) => kept.set(key, value));
  const query = kept.toString();
  res.writeHead(303, { Location: query ? `/?${query}` : '/' });
  res.end();
}

const TASK_ACTIONS = {
  toggle: (id) => store.toggle(id),
  edit: (id, form) => store.update(id, { title: form.title, owner: form.owner, priority: Number(form.priority), due: form.due }),
  delete: (id) => store.remove(id),
  restore: (id) => store.restore(id),
};

const server = http.createServer(async (req, res) => {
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
    return redirect(res, form.back);
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, name] = action;
    const form = await readForm(req);
    let task;
    try {
      task = TASK_ACTIONS[name](id, form);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return redirect(res, form.back, name === 'delete' ? { deleted: id } : {});
  }
  if (pathname === '/') {
    const query = url.searchParams.get('q') || '';
    const owner = url.searchParams.get('owner') || '';
    const deleted = store.getDeleted(url.searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { query, owner, deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, store };
