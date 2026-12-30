const { DEFAULT_SORT, PRIORITY_LABELS, SORT_LABELS, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function sortLinks(current) {
  return Object.keys(SORT_LABELS)
    .map((sort) => `<a href="/?sort=${sort}"${sort === current ? ' aria-current="true"' : ''}>${SORT_LABELS[sort]}</a>`).join('');
}

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
      </div>
    </li>`;
}

function ownerTable(tasks) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderPage(tasks, sort = DEFAULT_SORT) {
  const counts = summary(tasks);
  const shown = sortTasks(tasks, sort);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; line-height: 1.4; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0; }
    /* 44px is the smallest size that is easy to tap. */
    input, select, button, .sort a { box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0; padding: 8px 12px; font: inherit; }
    .add { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 24px 0; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 8px 20px; }
    .owners { margin: 24px 0; border-collapse: collapse; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:last-child, .owners td:last-child { padding-right: 0; }
    .owners th:first-child { text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    .owners thead th { color: #666; font-weight: normal; }
    .owners .late { color: #b00020; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 24px 0 12px; }
    .sort a { display: inline-flex; align-items: center; justify-content: center; border-radius: 4px; color: inherit; }
    .sort a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid #ddd; }
    li form { margin: 0; }
    li button { width: 44px; padding: 0; }
    .task { display: flex; flex: 1; flex-wrap: wrap; gap: 2px 16px; min-width: 0; }
    .title, .owner { min-width: 0; overflow-wrap: anywhere; }
    .owner:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 700px) {
      body { margin: 24px 16px; }
      .add input, .add select { flex: 1 1 120px; min-width: 0; }
      .add [name="title"], .title { flex: 1 0 100%; }
      .add label { flex: 1 1 200px; }
      .add button { flex: 1 1 80px; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-right: 16px; }
      .sort span { flex-basis: 100%; }
      .task { column-gap: 12px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${ownerTable(shown)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${shown.map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
