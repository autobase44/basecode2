const http = require('node:http');
const { createStore, todayISO } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromToday = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const sampleTasks = () => [
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromToday(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromToday(1) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1, due: daysFromToday(30) },
];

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

/** The list view the request came from (search and filter kept), as a local path. */
function returnParams(req) {
  try {
    const from = new URL(req.headers.referer || '/', 'http://localhost');
    const params = new URLSearchParams();
    ['q', 'owner'].forEach((key) => from.searchParams.get(key) && params.set(key, from.searchParams.get(key)));
    return params;
  } catch {
    return new URLSearchParams();
  }
}

function createApp(store = createStore(sampleTasks()), { today = todayISO } = {}) {
  return http.createServer(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const back = (extra = {}) => {
      const params = returnParams(req);
      Object.entries(extra).forEach(([key, value]) => params.set(key, value));
      const query = params.toString();
      res.writeHead(303, { Location: query ? `/?${query}` : '/' });
      res.end();
    };
    const fail = (error) => send(res, 400, 'text/plain', error.message);
    const missing = () => send(res, 404, 'text/plain', 'No such task');

    if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
    if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list(), today()));
    if (req.method === 'POST' && pathname === '/tasks') {
      const { title, owner, priority, due } = await readForm(req);
      try {
        store.add({ title, owner, priority: Number(priority) || 3, due });
      } catch (error) {
        return fail(error);
      }
      return back();
    }
    const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
    if (action) {
      const [, id, verb] = action;
      if (verb === 'toggle') return store.toggle(id) ? back() : missing();
      if (verb === 'delete') return store.remove(id) ? back({ undo: id }) : missing();
      if (verb === 'restore') return store.restore(id) ? back() : missing();
      const { title, owner, priority, due } = await readForm(req);
      try {
        return store.update(id, { title, owner, priority: Number(priority) || 3, due }) ? back() : missing();
      } catch (error) {
        return fail(error);
      }
    }
    if (pathname === '/') {
      return send(res, 200, 'text/html', renderPage(store.list(), {
        q: searchParams.get('q') || '',
        owner: searchParams.get('owner') || '',
        today: today(),
        undo: store.deletedTask(searchParams.get('undo')),
      }));
    }
    return send(res, 404, 'text/plain', 'Not found');
  });
}

const server = createApp();

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, createApp };
