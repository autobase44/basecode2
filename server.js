const http = require('node:http');
const { createStore, today } = require('./lib/tasks');
const { renderPage, filterQuery } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

/** A date `days` from today as YYYY-MM-DD, so the samples always include an overdue task. */
const fromToday = (days) => new Date(Date.parse(today()) + days * 86400000).toISOString().slice(0, 10);

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: fromToday(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: fromToday(3) },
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

const formFields = ({ title, owner, priority, due }) => ({ title, owner, priority: Number(priority) || 3, due });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  const filter = { q: url.searchParams.get('q') || '', owner: url.searchParams.get('owner') || '' };
  // Every action returns to the list with the same search and owner filter.
  const back = (extra) => { res.writeHead(303, { Location: `/${filterQuery(filter, extra)}` }); res.end(); };
  const missing = () => send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    try {
      store.add(formFields(await readForm(req)));
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, verb] = action;
    if (verb === 'toggle') return store.toggle(id) ? back() : missing();
    if (verb === 'delete') return store.remove(id) ? back({ undo: id }) : missing();
    if (verb === 'restore') return store.restore(id) ? back() : missing();
    const fields = formFields(await readForm(req));
    try {
      return store.update(id, fields) ? back() : missing();
    } catch (error) {
      if (!store.get(id)) return missing();
      return send(res, 400, 'text/html', renderPage(store.list(), { ...filter, edit: id, error: error.message }));
    }
  }
  if (pathname === '/') {
    const undo = store.deleted(url.searchParams.get('undo'));
    return send(res, 200, 'text/html', renderPage(store.list(), { ...filter, edit: url.searchParams.get('edit'), undo }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
