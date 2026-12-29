const http = require('node:http');
const { SORT_LABELS, createStore, filterTasks } = require('./lib/tasks');
const { renderPage, viewUrl } = require('./lib/page');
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

const isSort = (value) => Object.hasOwn(SORT_LABELS, value);

/** The sort order this browser chose last, from its cookie. */
function savedSort(req) {
  const [, value = ''] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return isSort(value) ? value : 'priority';
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  // The search and owner filter travel in the URL, so every action returns to the same view.
  const view = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const picked = searchParams.get('sort') || '';
  const sort = isSort(picked) ? picked : savedSort(req);
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  const page = (status, extra) => send(res, status, 'text/html', renderPage(store.list(), { view, sort, ...extra }));
  const missing = () => send(res, 404, 'text/plain', 'No such task');

  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      const task = store.add({ title, owner, priority: Number(priority) || 3, due });
      // Never hide the task someone just added behind the current filter.
      return redirect(filterTasks([task], view).length ? viewUrl('/', view) : '/');
    } catch (error) {
      return page(400, { error: error.message });
    }
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, name] = action;
    if (name === 'edit') {
      const fields = await readForm(req);
      try {
        return store.update(id, fields) ? redirect(viewUrl('/', view)) : missing();
      } catch (error) {
        return page(400, { error: error.message, editing: { ...store.find(id), ...fields } });
      }
    }
    if (name === 'delete') return store.remove(id) ? redirect(viewUrl('/', { ...view, deleted: id })) : missing();
    const changed = name === 'toggle' ? store.toggle(id) : store.restore(id);
    return changed ? redirect(viewUrl('/', view)) : missing();
  }
  if (pathname === '/') {
    if (isSort(picked)) res.setHeader('Set-Cookie', `sort=${picked}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    return page(200, {
      editing: store.find(searchParams.get('edit')),
      deleted: store.findDeleted(searchParams.get('deleted')),
    });
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
