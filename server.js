const http = require('node:http');
const { SORT_LABELS, createStore } = require('./lib/tasks');
const { queryString, renderPage } = require('./lib/page');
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

/** The sort picked in the form, else the one this browser picked before, else by priority. */
function chosenSort(req, searchParams) {
  const remembered = /(?:^|;\s*)sort=(\w+)/.exec(req.headers.cookie || '');
  return [searchParams.get('sort'), remembered && remembered[1]].find((sort) => Object.hasOwn(SORT_LABELS, sort)) || 'priority';
}

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const filter = { q: searchParams.get('q') || '', owner: searchParams.get('owner') || '' };
  const sort = chosenSort(req, searchParams);
  const redirect = (location) => { res.writeHead(303, { Location: location }); res.end(); };
  const back = (extra) => redirect(`/${queryString(filter, extra)}`);
  const page = (status, view) => send(res, status, 'text/html', renderPage(store.list(), { ...filter, sort, ...view }));
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due } = await readForm(req);
    const input = { title, owner, priority: Number(priority) || 3, due };
    try {
      store.add(input);
    } catch (error) {
      return page(400, { error: error.message, draft: input });
    }
    // Back to the full list, so a filter never hides the task that was just added.
    return redirect('/');
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, name] = action;
    const missing = () => send(res, 404, 'text/plain', 'No such task');
    if (name === 'toggle') return store.toggle(id) ? back() : missing();
    if (name === 'delete') return store.remove(id) ? back({ deleted: id }) : missing();
    if (name === 'restore') return store.restore(id) ? back() : missing();
    const { title, owner, priority, due } = await readForm(req);
    const input = { title, owner, priority, due };
    try {
      return store.update(id, input) ? back() : missing();
    } catch (error) {
      return page(400, { error: error.message, editId: id, draft: input });
    }
  }
  if (pathname === '/' && searchParams.has('sort')) res.setHeader('Set-Cookie', `sort=${sort}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
  if (pathname === '/') return page(200, { editId: searchParams.get('edit'), deleted: store.getDeleted(searchParams.get('deleted')) });
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
