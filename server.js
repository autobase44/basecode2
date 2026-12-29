const http = require('node:http');
const { SORT_LABELS, createStore, dayString } = require('./lib/tasks');
const { renderPage, withFilter } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5 },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: dayString(2) },
  { title: 'Update the price list', owner: 'Dana', priority: 3, due: dayString(-2) },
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

const knownSort = (value) => (Object.hasOwn(SORT_LABELS, value || '') ? value : undefined);

/** The sort order this browser chose last, if any. */
function rememberedSort(req) {
  const [, value] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return knownSort(value);
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const filter = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    // Without the filter, so the new task is always in view.
    return redirect('/');
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action) {
    let task;
    try {
      if (action === 'toggle') task = store.toggle(id);
      if (action === 'edit') task = store.update(id, await readForm(req));
      if (action === 'delete') task = store.remove(id);
      if (action === 'restore') task = store.restore(id);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return redirect(withFilter('/', filter, action === 'delete' ? { deleted: task.id } : {}));
  }
  if (pathname === '/') {
    const chosen = knownSort(searchParams.get('sort'));
    if (chosen) res.setHeader('Set-Cookie', `sort=${chosen}; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly`);
    const view = { ...filter, sort: chosen || rememberedSort(req), edit: searchParams.get('edit'), deleted: store.getDeleted(searchParams.get('deleted')) };
    return send(res, 200, 'text/html', renderPage(store.list(), view));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
