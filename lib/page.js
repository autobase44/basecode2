const { PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function sortLinks(current) {
  return Object.entries(SORT_LABELS)
    .map(([value, label]) => `<a href="/?sort=${value}"${value === current ? ' aria-current="true"' : ''}>${label}</a>`).join('');
}

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <span class="details">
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
    .task, .details { display: flex; gap: 12px; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 20px; }
    .sort a { padding: 8px 10px; border-radius: 4px; color: inherit; }
    .sort a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { white-space: nowrap; }
    @media (max-width: 480px) {
      .task { flex-direction: column; gap: 2px; }
      .details { flex-wrap: wrap; row-gap: 2px; }
      .sort span { flex-basis: 100%; }
    }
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
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
