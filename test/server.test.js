const test = require('node:test');
const assert = require('node:assert');
const { server } = require('../server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });

const get = async (path) => (await fetch(base + path)).text();
const post = (path, form = {}) => fetch(base + path, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
const addTask = async (form) => {
  assert.strictEqual((await post('/tasks', form)).status, 303);
  const html = await get(`/?${new URLSearchParams({ q: form.title })}`);
  return html.match(/<li id="task-(\d+)"/)[1];
};

test('the page counts the sample tasks correctly', async () => {
  assert.match(await get('/'), /1 of 5 done, 4 open/);
});

test('a task is shown as overdue until it is done', async () => {
  const id = await addTask({ title: 'Late one', due: '2020-01-02' });
  const late = await get('/?q=Late+one');
  assert.match(late, /class="overdue"/);
  assert.match(late, /Overdue<\/strong> Due <time datetime="2020-01-02">2 Jan 2020/);
  assert.match(await get('/digest'), /- Late one - overdue, was due 2020-01-02/);
  await post(`/tasks/${id}/toggle`);
  assert.doesNotMatch(await get('/?q=Late+one'), /Overdue<\/strong>/);
  assert.doesNotMatch(await get('/digest'), /Late one/);
});

test('a task is edited in its row and keeps the filter', async () => {
  const id = await addTask({ title: 'Edit me', owner: 'Dana', due: '2030-01-02' });
  assert.match(await get(`/?edit=${id}`), new RegExp(`action="/tasks/${id}/edit"`));
  const saved = await post(`/tasks/${id}/edit?q=Edit&owner=Zoë+%26+Co`, { title: 'Edited "well"', owner: 'Zoë & Co', priority: '5', due: '' });
  assert.strictEqual(saved.status, 303);
  const html = await get(saved.headers.get('location'));
  assert.match(html, /<span class="title">Edited &quot;well&quot;<\/span>\s*<span class="owner">Zoë &amp; Co<\/span>\s*<span class="priority p5">/);
  assert.doesNotMatch(html, /2 Jan 2030/);
});

test('a refused edit shows why and keeps what was typed', async () => {
  const id = await addTask({ title: 'Keep me' });
  const refused = await post(`/tasks/${id}/edit`, { title: ' ', owner: 'Typed', priority: '3', due: '' });
  assert.strictEqual(refused.status, 400);
  const html = await refused.text();
  assert.match(html, /role="alert">A task needs a title/);
  assert.match(html, /value="Typed"/);
  assert.match(await get('/?q=Keep+me'), /<span class="title">Keep me</);
});

test('a deleted task offers undo, which brings it back', async () => {
  const id = await addTask({ title: 'Remove me' });
  const gone = await post(`/tasks/${id}/delete?q=Remove`);
  const location = gone.headers.get('location');
  assert.strictEqual(location, `/?q=Remove&deleted=${id}`);
  const html = await get(location);
  assert.match(html, /No tasks match/);
  assert.ok(html.includes(`action="/tasks/${id}/restore?q=Remove"`));
  assert.strictEqual((await post(`/tasks/${id}/restore`)).status, 303);
  const back = await get(location);
  assert.match(back, /<span class="title">Remove me</);
  assert.doesNotMatch(back, /Undo/);
});

test('adding a task drops a filter that would hide it', async () => {
  assert.strictEqual((await post('/tasks?q=abc', { title: 'abc 1' })).headers.get('location'), '/?q=abc');
  assert.strictEqual((await post('/tasks?q=abc', { title: 'other' })).headers.get('location'), '/');
});

test('changing a task that does not exist is a 404', async () => {
  for (const action of ['toggle', 'edit', 'delete', 'restore']) {
    assert.strictEqual((await post(`/tasks/9999/${action}`, { title: 'x' })).status, 404);
  }
});

test('the chosen order is remembered, also with a filter and after a change', async () => {
  await addTask({ title: 'Sort later', due: '2030-02-01', priority: '5' });
  const id = await addTask({ title: 'Sort sooner', due: '2030-01-01', priority: '1' });
  const load = async (path, cookie = '') => {
    const response = await fetch(base + path, { headers: { cookie } });
    const html = await response.text();
    return {
      cookie: response.headers.get('set-cookie'),
      titles: [...html.matchAll(/class="title">(Sort [^<]*)</g)].map((match) => match[1]),
      selected: html.match(/<option value="(priority|due|owner)" selected>/)[1],
    };
  };
  const byPriority = ['Sort later', 'Sort sooner'];
  const byDue = ['Sort sooner', 'Sort later'];

  const first = await load('/');
  assert.deepStrictEqual(first, { cookie: null, titles: byPriority, selected: 'priority' });

  const chosen = await load('/?sort=due');
  assert.deepStrictEqual(chosen.titles, byDue);
  const cookie = `other=1; ${chosen.cookie.split(';')[0]}`;
  assert.match(chosen.cookie, /Max-Age=31536000/);
  assert.deepStrictEqual(await load('/', cookie), { cookie: null, titles: byDue, selected: 'due' });
  assert.deepStrictEqual((await load('/?q=sort', cookie)).titles, byDue);

  const saved = await fetch(`${base}/tasks/${id}/edit?q=sort`, {
    method: 'POST', body: new URLSearchParams({ priority: '2' }), headers: { cookie }, redirect: 'manual',
  });
  assert.deepStrictEqual((await load(saved.headers.get('location'), cookie)).titles, byDue);
});

test('an unknown order is ignored', async () => {
  for (const [path, cookie] of [['/?sort=nope', ''], ['/?sort=constructor', ''], ['/', 'sort=toString']]) {
    const response = await fetch(base + path, { headers: { cookie } });
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.headers.get('set-cookie'), null);
    assert.match(await response.text(), /<option value="priority" selected>/);
  }
});

test('the owner summary follows the filters and changes with the tasks', async () => {
  const lines = async (path) => [...(await get(path)).matchAll(/<th scope="row">(.*?)<\/th><td>(\d+)<\/td><td>(\d+)<\/td><td[^>]*>(\d+)</g)]
    .map((match) => match.slice(1).join(' '));
  const id = await addTask({ title: 'Count late', owner: 'A & B', due: '2020-01-01' });
  await addTask({ title: 'Count two', owner: 'A & B' });
  await addTask({ title: 'Count three', owner: 'Cy' });
  await addTask({ title: 'Count four' });
  assert.deepStrictEqual(await lines('/?q=count'), ['A &amp; B 2 0 1', 'Cy 1 0 0', 'No owner 1 0 0']);
  assert.deepStrictEqual(await lines('/?owner=A+%26+B'), ['A &amp; B 2 0 1']);
  assert.deepStrictEqual(await lines('/?q=two&owner=A+%26+B'), ['A &amp; B 1 0 0']);
  await post(`/tasks/${id}/toggle`);
  assert.deepStrictEqual(await lines('/?owner=A+%26+B'), ['A &amp; B 1 1 0']);
  await post(`/tasks/${id}/edit`, { owner: 'Cy' });
  assert.deepStrictEqual(await lines('/?q=count'), ['A &amp; B 1 0 0', 'Cy 1 1 0', 'No owner 1 0 0']);
  await post(`/tasks/${id}/delete`);
  assert.deepStrictEqual(await lines('/?owner=Cy'), ['Cy 1 0 0']);
  assert.doesNotMatch(await get('/?q=nothing+like+this'), /<table/);
});
