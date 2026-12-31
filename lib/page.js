const { PRIORITY_LABELS, searchTasks, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task, query) {
  const search = query ? `?q=${encodeURIComponent(query)}` : '';
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle${search}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function matchCount(count, query) {
  const matches = { 0: 'No tasks match', 1: '1 task matches' }[count] || `${count} tasks match`;
  return `<p data-testid="matches">${matches} “${escape(query)}”.</p>`;
}

function renderPage(tasks, query = '') {
  const found = sortTasks(searchTasks(tasks, query));
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    form[role=search] { margin-top: 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <button>Add</button>
  </form>
  <form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(query)}" placeholder="Title or owner" aria-label="Search tasks by title or owner">
    <button>Search</button>
    ${query ? '<button form="clear-search">Clear</button>' : ''}
  </form>
  <form id="clear-search" action="/" hidden></form>
  ${query ? matchCount(found.length, query) : ''}
  <ul>${found.map((task) => row(task, query)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
