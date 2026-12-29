const { PRIORITY_LABELS, SORTS, DEFAULT_SORT, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function sortLinks(current) {
  return Object.entries(SORTS)
    .map(([key, { label }]) => `<a href="/?sort=${key}"${key === current ? ' aria-current="true"' : ''}>${label}</a>`).join('');
}

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <span class="meta">
          ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
          ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
        </span>
      </div>
    </li>`;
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
    .add, .sort, .task, .meta { display: flex; flex-wrap: wrap; align-items: center; }
    .add { gap: 8px; }
    .sort { gap: 4px 16px; margin: 24px 0 8px; }
    .sort a { color: inherit; padding: 4px 0; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .task { gap: 2px 12px; }
    .title { overflow-wrap: anywhere; }
    .meta { gap: 2px 12px; }
    @media (max-width: 480px) {
      body { margin: 24px 16px; }
      .meta { flex-basis: 100%; }
    }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks" class="add">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
