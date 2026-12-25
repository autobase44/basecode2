const test = require('node:test');
const assert = require('node:assert');
const { createStore } = require('../lib/tasks');
const { renderPage } = require('../lib/page');

const on = '2026-12-25';
const sample = () => createStore([
  { title: 'Renew the domain', owner: 'Dana', priority: 5, due: '2026-12-20' },
  { title: 'Reply to the supplier', owner: 'Omar', priority: 4, due: '2026-12-30' },
  { title: 'Update the price list', owner: 'Dana', priority: 3 },
  { title: 'Order new chairs', owner: 'Lee', priority: 2, done: true, due: '2026-12-01' },
]);
const rowOf = (html, id) => html.match(new RegExp(`<li class="[^"]*" data-id="${id}">[\\s\\S]*?</li>`))[0];

test('1. the top line shows the real done count', () => {
  assert.match(renderPage(sample().list(), { on }), /1 of 4 done, 3 open/);
});

test('2. due dates show and only open past-due tasks are marked overdue', () => {
  const html = renderPage(sample().list(), { on });
  assert.match(rowOf(html, 1), /class="overdue"[\s\S]*Due 2026-12-20[\s\S]*Overdue/);
  assert.match(rowOf(html, 2), /Due 2026-12-30/);
  assert.doesNotMatch(rowOf(html, 2), /overdue|Overdue/);
  assert.doesNotMatch(rowOf(html, 4), /Overdue/);
  assert.doesNotMatch(rowOf(html, 3), /Due /);
});

test('3. the row being edited turns into fields with the current values', () => {
  const html = renderPage(sample().list(), { on, edit: '3', q: 'the' });
  const row = html.match(/<li class="editing" data-id="3">[\s\S]*?<\/li>/)[0];
  assert.match(row, /action="\/tasks\/3\/edit\?q=the"/);
  assert.match(row, /name="title" value="Update the price list"/);
  assert.match(row, /name="owner" value="Dana"/);
  assert.match(row, /<option value="3" selected>Normal/);
  assert.match(html, /href="\/\?q=the&amp;edit=1"/, 'other rows keep an Edit link that keeps the filter');
});

test('4. a just-deleted task offers an Undo button', () => {
  const store = sample();
  const undo = store.remove(2);
  const html = renderPage(store.list(), { on, undo });
  assert.match(html, /Deleted “Reply to the supplier”/);
  assert.match(html, /action="\/tasks\/2\/restore"><button>Undo/);
  assert.doesNotMatch(html, /data-id="2"/);
});

test('5. search and owner filter narrow the list together and keep their values', () => {
  const html = renderPage(sample().list(), { on, q: 'price', owner: 'Dana' });
  assert.match(html, /data-id="3"/);
  assert.doesNotMatch(html, /data-id="1"|data-id="2"|data-id="4"/);
  assert.match(html, /name="q" value="price"/);
  assert.match(html, /<option value="Dana" selected>Dana/);
  assert.match(html, /Showing 1 of 4/);
});

test('user text is escaped', () => {
  const html = renderPage(createStore([{ title: '<b>"x"</b>', owner: "O'Neil" }]).list(), { on, edit: 1 });
  assert.doesNotMatch(html, /<b>"x"/);
  assert.match(html, /value="&lt;b&gt;&quot;x&quot;&lt;\/b&gt;"/);
  assert.match(html, /value="O&#39;Neil"/);
});
