const { PRIORITY_LABELS, SORTS, DEFAULT_SORT, sortTasks, summary, ownerSummary } = require('./tasks');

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

function ownerTable(tasks) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/** Every count and row comes from `tasks`, so passing a filtered list filters the whole page. */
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
    ul { list-style: none; margin: 0; padding: 0; }
    button, input, select { box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0; padding: 8px 12px; font: inherit; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    .add, .sort, .task, .meta { display: flex; flex-wrap: wrap; align-items: center; }
    .add { gap: 12px; margin: 24px 0 32px; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 8px 20px; }
    .sort { gap: 0 16px; margin: 16px 0 8px; }
    .sort a { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    li button { width: 44px; padding: 0; }
    .task { flex: 1; min-width: 0; min-height: 44px; align-content: center; gap: 2px 12px; overflow-wrap: anywhere; }
    .meta { gap: 2px 12px; }
    .owners { margin-top: 32px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 6px 0 6px 20px; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners thead th, .owners tbody th { font-weight: normal; }
    .owners thead th { color: #666; border-bottom: 1px solid #ddd; }
    .owners .overdue { color: red; font-weight: bold; }
    @media (max-width: 480px) {
      body { margin: 24px 16px; }
      .add { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
      .add input[name="title"] { grid-column: 1 / -1; }
      .add label input { flex: 1; min-width: 0; }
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
  ${ownerTable(tasks)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
