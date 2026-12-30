const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta">
        ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<time datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
      </span>
    </li>`;
}

function sortLinks(current) {
  return Object.entries(SORTS)
    .map(([value, { label }]) => `<a href="/?sort=${value}"${value === current ? ' aria-current="true"' : ''}>${label}</a>`).join('');
}

function renderPage(tasks, sort = DEFAULT_SORT) {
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
    li button { width: 28px; padding: 1px 0; }
    label { white-space: nowrap; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 12px; }
    .sort { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 20px; }
    .sort a { color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    @media (max-width: 480px) {
      li { flex-wrap: wrap; row-gap: 2px; }
      li .title { flex: 1 1 calc(100% - 60px); }
      li .meta { margin-left: 40px; }
      .sort a { padding: 8px 0; }
      .sort { align-items: center; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <label>Due <input name="due" type="date"></label>
    <select name="priority" aria-label="Priority">${options}</select>
    <button>Add</button>
  </form>
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
