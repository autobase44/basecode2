const http = require('node:http');
const { createStore } = require('./lib/tasks');
const { renderPage } = require('./lib/page');
const { renderArchive } = require('./lib/archive');
const { digest } = require('./lib/digest');
const flags = require('./lib/flags');
const { renderWorkload } = require('./lib/workload');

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

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  const back = (location = '/') => { res.writeHead(303, { Location: location }); res.end(); };
  if (pathname === '/health') return send(res, 200, 'application/json', '{"status":"ok"}');
  if (pathname === '/digest') return send(res, 200, 'text/plain', digest(store.list()));
  if (req.method === 'POST' && pathname === '/tasks') {
    const { title, owner, priority } = await readForm(req);
    try {
      store.add({ title, owner, priority: Number(priority) || 3 });
    } catch (error) {
      return send(res, 400, 'text/plain', error.message);
    }
    return back();
  }
  const toggled = req.method === 'POST' && pathname.match(/^\/tasks\/(\d+)\/toggle$/);
  if (toggled) return store.toggle(toggled[1]) ? back() : send(res, 404, 'text/plain', 'No such task');
  const restored = req.method === 'POST' && pathname.match(/^\/archive\/(\d+)\/restore$/);
  if (restored) return store.restore(restored[1]) ? back('/archive') : send(res, 404, 'text/plain', 'No such task');
  if (pathname === '/archive') return send(res, 200, 'text/html', renderArchive(store.list()));
  if (pathname === '/') return send(res, 200, 'text/html', renderPage(store.list()));
  if (flags.workload && pathname === '/workload') return send(res, 200, 'text/html', renderWorkload(store.list()));
  return send(res, 404, 'text/plain', 'Not found');
});

if (require.main === module) server.listen(PORT, () => console.log(`Listening on ${PORT}`));

module.exports = { server };
