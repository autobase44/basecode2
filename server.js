const http = require('node:http');
const { createStore, todayString } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromToday = (days) => todayString(new Date(Date.now() + days * 86400000));

const store = createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromToday(3) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromToday(-2) },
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

/** Redirects to the page, keeping the search and owner filter the form came from. */
function redirectBack(res, back = '', extra = {}) {
  const from = new URLSearchParams(back);
  const params = new URLSearchParams();
  ['q', 'owner'].forEach((key) => { if (from.get(key)) params.set(key, from.get(key)); });
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const query = params.toString();
  res.writeHead(303, { Location: query ? `/?${query}` : '/' });
  res.end();
}

const notFound = (res) => send(res, 404, 'text/plain', 'No such task');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const { pathname } = url;
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority, due, back } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3, due });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return redirectBack(res, back);
  }
  const action = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
  if (action) {
    const [, id, verb] = action;
    const form = await readForm(req);
    if (verb === 'toggle') return store.toggle(id) ? redirectBack(res, form.back) : notFound(res);
    if (verb === 'delete') return store.remove(id) ? redirectBack(res, form.back, { undo: id }) : notFound(res);
    if (verb === 'restore') return store.restore(id) ? redirectBack(res, form.back) : notFound(res);
    try {
      if (!store.update(id, { ...form, priority: Number(form.priority) || 3 })) return notFound(res);
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return redirectBack(res, form.back);
  }
  if (pathname === '/') {
    const get = (key) => url.searchParams.get(key) || '';
    const undo = get('undo') ? store.deleted(get('undo')) : null;
    return send(res, 200, 'text/html', renderPage(store.list(), { q: get('q'), owner: get('owner'), edit: get('edit') || null, undo }));
  }
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server, store };
