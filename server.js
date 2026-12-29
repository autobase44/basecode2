const http = require('node:http');
const { createStore, filterTasks, isSort } = require('./lib/tasks');
const { renderPage, urlFor } = require('./lib/page');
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

/** The order this browser chose last, kept in a cookie. */
function savedSort(req) {
  const [, name] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return isSort(name) ? name : 'priority';
}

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
  const chosenSort = searchParams.get('sort');
  const sort = isSort(chosenSort) ? chosenSort : savedSort(req);
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  const page = (status, options) => send(res, status, 'text/html', renderPage(store.list(), { filters, sort, ...options }));
  const missing = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      const task = store.add({ title, owner, due, priority: Number(priority) || 3 });
      // Drop a filter that would hide the task just added.
      return redirect(urlFor('/', filterTasks([task], filters).length ? filters : {}));
    } catch (error) {
      return page(400, { error: error.message, draft: { title, owner, priority, due } });
    }
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, name] = action;
    if (name === 'edit') {
      const form = await readForm(req);
      const changes = Object.fromEntries(['title', 'owner', 'priority', 'due'].filter((key) => key in form).map((key) => [key, form[key]]));
      try {
        return store.update(id, changes) ? redirect(urlFor('/', filters)) : missing();
      } catch (error) {
        return page(400, { error: error.message, editId: Number(id), draft: changes });
      }
    }
    if (name === 'delete') return store.remove(id) ? redirect(urlFor('/', filters, { deleted: id })) : missing();
    return store[name](id) ? redirect(urlFor('/', filters)) : missing();
  }
  if (pathname === '/') {
    if (isSort(chosenSort)) res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    return page(200, { editId: Number(searchParams.get('edit')) || null, deleted: store.findDeleted(searchParams.get('deleted')) });
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
