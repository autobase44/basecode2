const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/page');

const task = (extra) => ({ id: 1, title: 'a task', priority: 3, owner: '', due: '', done: false, ...extra });
// Only the rendered list matters here, not the stylesheet rules it mentions.
const list = (tasks) => {
  const html = renderPage(tasks);
  return html.slice(html.indexOf('<ul>'));
};

test('a due date is shown in the list', () => {
  assert.match(list([task({ due: '2999-01-05' })]), /class="due" data-due="2999-01-05">Due Jan 5 2999</);
});

test('an open task past its due date stands out as overdue', () => {
  const html = list([task({ due: '2000-01-05' }), task({ id: 2, title: 'future', due: '2999-01-05' })]);
  assert.match(html, /<li class="overdue">/);
  assert.match(html, /class="due overdue" data-due="2000-01-05">Overdue Jan 5 2000</);
  assert.doesNotMatch(html, /future<\/span>[\s\S]*class="due overdue"/);
});

test('a finished task is not called overdue', () => {
  const html = list([task({ due: '2000-01-05', done: true })]);
  assert.doesNotMatch(html, /overdue/);
  assert.match(html, /data-due="2000-01-05">Due Jan 5 2000</);
});
