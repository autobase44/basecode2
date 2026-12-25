const http = require('node:http');
const { createStore } = require('./lib/tasks');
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

/** The filter and the row or notice to show, as kept in the page's address. */
function readView(params) {
  return {
    q: params.get('q') || '',
    owner: params.get('owner') || '',
    editing: params.has('edit') ? { id: Number(params.get('edit')) } : null,
    deleted: store.getDeleted(params.get('deleted')),
  };
}

async function changeTask(req, res, id, action, view) {
  const back = (extra) => { res.writeHead(303, { Location: withFilter('/', view, extra) }); res.end(); };
  const missing = () => send(res, 404, 'text/plain', 'No such task');
  if (action === 'toggle') return store.toggle(id) ? back() : missing();
  if (action === 'delete') return store.remove(id) ? back({ deleted: id }) : missing();
  if (action === 'undo') return store.restore(id) ? back() : missing();
  const { title = '', owner = '', priority = '', due = '' } = await readForm(req);
  const values = { title, owner, priority, due };
  try {
    return store.update(id, values) ? back() : missing();
  } catch (error) {
    const editing = { id: Number(id), values, error: error.message };
    return send(res, 400, 'text/html', renderPage(store.list(), { ...view, editing }));
  }
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    res.writeHead(303, { Location: '/' });
    return res.end();
  }
  const change = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|undo)$/);
  if (change) return changeTask(req, res, change[1], change[2], readView(searchParams));
  if (pathname === '/') return send(res, 200, 'text/html', renderPage(store.list(), readView(searchParams)));
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
