const http = require('node:http');
const { SORT_LABELS, createStore } = require('./lib/tasks');
const { renderPage, withView } = require('./lib/page');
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

const isSort = (value) => Object.hasOwn(SORT_LABELS, value || '');

/** The order this browser chose last, kept in a cookie so it survives reloads and new visits. */
function savedSort(req) {
  const [, value] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return isSort(value) ? value : 'priority';
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const view = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  // Back to the list with the search and owner filter still on.
  const back = (extra) => redirect(withView('/', view, extra));
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action) {
    let task;
    if (action === 'toggle') task = store.toggle(id);
    if (action === 'delete') task = store.remove(id);
    if (action === 'restore') task = store.restore(id);
    if (action === 'edit') {
      try {
        task = store.update(id, await readForm(req));
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return back(action === 'delete' ? { deleted: task.id } : {});
  }
  if (pathname === '/') {
    const chosen = searchParams.get('sort');
    const sort = isSort(chosen) ? chosen : savedSort(req);
    if (isSort(chosen)) res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    const deleted = store.getDeleted(searchParams.get('deleted'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...view, sort, edit: searchParams.get('edit'), deleted }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
