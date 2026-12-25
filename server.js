const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

// Sample due dates are relative to today so the overdue styling always has something to show.
const daysFromNow = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromNow(2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromNow(-1) },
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

// Back to the list, keeping only the search and owner filter the form carried.
function redirect(res, form = {}, extra = {}) {
  const kept = new URLSearchParams(form.return || '');
  const params = new URLSearchParams();
  ['q', 'owner'].forEach((key) => kept.get(key) && params.set(key, kept.get(key)));
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: query ? `/?${query}` : '/' });
  res.end();
}

const taskFields = ({ title, owner = '', priority, due = '' }) => ({ title, owner, priority: Number(priority) || 3, due });

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (pathname === '/') {
    return send(res, 200, 'text/html', renderPage(store.list(), {
      q: searchParams.get('q') || '',
      owner: searchParams.get('owner') || '',
      undo: searchParams.get('undo') ? store.deleted(searchParams.get('undo')) : null,
    }));
  }
  if (req.method !== 'POST') return send(res, 404, 'text/plain', 'Not found');
  const form = await readForm(req);
  if (pathname === '/tasks') {
    try {
      store.add(taskFields(form));
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return redirect(res, form);
  }
  const action = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (!action) return send(res, 404, 'text/plain', 'Not found');
  const [, id, verb] = action;
  let task;
  try {
    task = {
      toggle: () => store.toggle(id),
      edit: () => store.update(id, taskFields(form)),
      delete: () => store.remove(id),
      restore: () => store.restore(id),
    }[verb]();
  } catch (error) {
    return send(res, 400, 'text/plain', error.message);
  }
  if (!task) return send(res, 404, 'text/plain', 'No such task');
  return redirect(res, form, verb === 'delete' ? { undo: task.id } : {});
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
