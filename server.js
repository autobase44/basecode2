const http = require('node:http');
const { DEFAULT_SORT, createStore, isSort } = require('./lib/tasks');
const { pageUrl, renderPage } = require('./lib/page');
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

/** The sort this browser chose last, kept in a cookie. */
function savedSort(req) {
  const [, name] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return isSort(name) ? name : DEFAULT_SORT;
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const filter = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const back = (extra) => { res.writeHead(303, { Location: pageUrl('/', filter, extra) }); res.end(); };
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
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, name] = action;
    let task;
    try {
      if (name === 'toggle') task = store.toggle(id);
      if (name === 'edit') task = store.update(id, await readForm(req));
      if (name === 'delete') task = store.remove(id);
      if (name === 'restore') task = store.restore(id);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return back(name === 'delete' ? { deleted: id } : {});
  }
  if (pathname === '/') {
    const chosen = searchParams.get('sort');
    if (isSort(chosen)) {
      res.setHeader('Set-Cookie', `sort=${chosen}; Path=/; Max-Age=31536000; SameSite=Lax`);
      return back();
    }
    return send(res, 200, 'text/html', renderPage(store.list(), {
      filter,
      sort: savedSort(req),
      editId: Number(searchParams.get('edit')),
      deleted: store.findDeleted(searchParams.get('deleted')),
    }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
