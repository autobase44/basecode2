const http = require('node:http');
const { DEFAULT_SORT, createStore, filterTasks, isSort } = require('./lib/tasks');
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

/** The order this browser chose last, kept in a cookie. */
function savedSort(req) {
  const [, name] = (req.headers.cookie || '').match(/(?:^|;\s*)sort=([^;]*)/) || [];
  return isSort(name) ? name : DEFAULT_SORT;
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const filter = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const back = (view = filter, extra = {}) => { res.writeHead(303, { Location: withFilter('/', view, extra) }); res.end(); };
  const page = (status, view) => send(res, status, 'text/html', renderPage(store.list(), { ...filter, sort: savedSort(req), ...view }));
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const draft = await readForm(req);
    try {
      const task = store.add({ ...draft, priority: Number(draft.priority) || 3 });
      // A new task the filter would hide looks lost, so show the whole list instead.
      return back(filterTasks([task], filter).length ? filter : {});
    } catch (error) {
      return page(400, { error: error.message, draft });
    }
  }
  const [, id, action] = (req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/)) || [];
  if (action === 'edit') {
    const { title, owner, priority, due } = await readForm(req);
    const draft = Object.fromEntries(Object.entries({ title, owner, priority, due }).filter(([, value]) => value !== undefined));
    try {
      return store.update(id, draft) ? back() : send(res, 404, 'text/plain', 'No such task');
    } catch (error) {
      return page(400, { error: error.message, draft, edit: id });
    }
  }
  if (action) {
    const task = { toggle: store.toggle, delete: store.remove, restore: store.restore }[action](id);
    if (!task) return send(res, 404, 'text/plain', 'No such task');
    return back(filter, action === 'delete' ? { deleted: task.id } : {});
  }
  const sort = searchParams.get('sort');
  if (pathname === '/' && isSort(sort)) {
    // Remember the choice, then drop it from the address so an old link or tab can't override a newer one.
    res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    return back(filter, { deleted: searchParams.get('deleted') });
  }
  if (pathname === '/') return page(200, { edit: searchParams.get('edit'), deleted: store.deleted(searchParams.get('deleted')) });
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
