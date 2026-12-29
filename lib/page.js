const { DEFAULT_SORT, PRIORITY_LABELS, SORT_LABELS, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function sortLinks(current) {
  return Object.keys(SORT_LABELS)
    .map((sort) => `<a href="/?sort=${sort}"${sort === current ? ' aria-current="true"' : ''}>${SORT_LABELS[sort]}</a>`).join('');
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

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta">
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
      </span>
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
    input, select, button { box-sizing: border-box; min-height: 36px; padding: 6px 10px; font-size: 16px; }
    button { min-width: 36px; }
    .add { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 24px 0; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 6px 20px; }
    ul { list-style: none; margin: 16px 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 8px 0; }
    li form { margin: 0; }
    li button { width: 36px; padding: 0; }
    .title { min-width: 0; overflow-wrap: anywhere; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .meta .owner:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .owners { margin: 24px 0; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 6px 20px 6px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    .owners thead th { border-bottom: 1px solid #ccc; font-weight: normal; color: #666; }
    .owners .late { color: #b00020; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 24px; }
    .sort a { display: flex; align-items: center; box-sizing: border-box; min-height: 36px; padding: 6px 12px; border-radius: 4px; color: inherit; }
    .sort a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    @media (max-width: 700px) {
      body { margin: 24px 20px; }
      input, select, button, .sort a { min-height: 44px; }
      button { min-width: 44px; }
      .add > input, .add button { flex: 1 0 100%; }
      .add select, .add label { flex: 1 1 auto; }
      .add label input { flex: 1; min-width: 0; }
      .sort span { flex-basis: 100%; }
      li { display: grid; grid-template-columns: 44px 1fr; gap: 2px 12px; padding: 10px 0; }
      li form { grid-row: span 2; }
      li button { width: 44px; }
      .meta { font-size: 14px; gap: 2px 12px; }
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
  ${ownerTable(tasks)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
