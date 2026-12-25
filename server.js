const http = require('node:http');
const { createStore, today } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { digest } = require('./lib/digest');

const PORT = Number(process.env.PORT) || 3000;

const daysFromToday = (days) => today(new Date(Date.now() + days * 86400000));

const sampleTasks = () => [
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: daysFromToday(-2) },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: daysFromToday(3) },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true, due: daysFromToday(-5) },
  { title: 'Plan the summer party', owner: 'Omar', priority: 1 },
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

const DELETED_COOKIE = 'deleted';

/** Back to the list; after a delete, a one-time cookie tells the page which task to offer undo for. */
function redirect(res, deletedId) {
  const headers = { Location: '/' };
  if (deletedId) headers['Set-Cookie'] = `${DELETED_COOKIE}=${deletedId}; Path=/; Max-Age=300; HttpOnly; SameSite=Lax`;
  res.writeHead(303, headers);
  res.end();
}

const readCookie = (req, name) => (req.headers.cookie || '').split(/;\s*/)
  .map((pair) => pair.split('=')).find(([key]) => key === name)?.[1];

function createServer(store = createStore(sampleTasks())) {
  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
    if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
    if (pathname === '/') {
      const deleted = store.deleted(readCookie(req, DELETED_COOKIE));
      if (deleted) res.setHeader('Set-Cookie', `${DELETED_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
      return send(res, 200, 'text/html', renderPage(store.list(), { deleted }));
    }
    if (req.method !== 'POST') return send(res, 404, 'text/plain', 'Not found');

    const form = await readForm(req);
    if (pathname === '/tasks') {
      try {
        store.add({ title: form.title, owner: form.owner, priority: Number(form.priority) || 3, due: form.due });
      } catch (error) {
        return send(res, 400, 'text/plain', error.message);
      }
      return redirect(res);
    }
    const action = pathname.match(/^\/tasks\/(\d+)\/(toggle|edit|delete|restore)$/);
    if (!action) return send(res, 404, 'text/plain', 'Not found');
    const [, id, verb] = action;
    const missing = () => send(res, 404, 'text/plain', 'No such task');
    if (verb === 'toggle') return store.toggle(id) ? redirect(res) : missing();
    if (verb === 'delete') return store.remove(id) ? redirect(res, id) : missing();
    if (verb === 'restore') return store.restore(id) ? redirect(res) : missing();
    try {
      const updated = store.update(id, { title: form.title, owner: form.owner, priority: Number(form.priority), due: form.due });
      return updated ? redirect(res) : missing();
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
  });
}

const server = createServer();

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { createServer, sampleTasks, server };
