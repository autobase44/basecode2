const { PRIORITY_LABELS, sortTasks, filterTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks, query = '') {
  const counts = summary(tasks);
  const shown = filterTasks(tasks, query);
  const trimmed = String(query).trim();
  const searchInfo = trimmed
    ? `<p data-testid="match-count">${shown.length} of ${counts.total} ${shown.length === 1 ? 'task matches' : 'tasks match'} “${escape(trimmed)}”
      <a class="clear" href="/" data-testid="clear-search">Clear</a></p>`
    : '';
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
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .search { margin: 16px 0; }
    .clear { margin-left: 8px; }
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
  <form method="get" action="/" class="search">
    <input type="search" name="q" value="${escape(query)}" placeholder="Search by title or owner" aria-label="Search by title or owner">
    <button>Search</button>
  </form>
  ${searchInfo}
  <ul>${sortTasks(shown).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
