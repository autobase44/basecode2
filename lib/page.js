const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <span class="details">
          <span class="owner">${escape(task.owner)}</span>
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>${task.due ? `
          <time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
        </span>
      </div>
    </li>`;
}

function renderPage(tasks, sort = DEFAULT_SORT) {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortLinks = Object.entries(SORTS)
    .map(([value, { label }]) => `<a href="/?sort=${value}"${value === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; align-items: flex-start; gap: 12px; padding: 6px 0; }
    .task, .details { display: flex; flex-wrap: wrap; gap: 4px 12px; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 24px; }
    .sort a { padding: 8px 10px; border-radius: 6px; color: inherit; }
    .sort a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    @media (max-width: 480px) { .sort span, .details { flex-basis: 100%; } }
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
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
