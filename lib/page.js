const { PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, sortTasks, summary, ownerSummary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDue = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="details">
        <span class="title">${escape(task.title)}</span>
        <span class="meta">
          ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
          ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDue(task.due)}</time>` : ''}
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        </span>
      </div>
    </li>`;
}

function ownerTable(tasks) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th>
      <td>${open}</td>
      <td>${done}</td>
      <td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderPage(tasks, sort = DEFAULT_SORT) {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortLinks = Object.keys(SORT_LABELS)
    .map((key) => `<a href="/?sort=${key}"${key === sort ? ' aria-current="true"' : ''}>${SORT_LABELS[key]}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 800px; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0; }
    input, select, button { font: inherit; min-height: 44px; padding: 8px 12px; border: 1px solid #888; border-radius: 6px; background: #fff; color: inherit; }
    button { min-width: 44px; background: #f0f0f0; cursor: pointer; }
    .add { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0; }
    .add input { min-width: 0; }
    .add [name="title"] { flex: 2 1 180px; }
    .add [name="owner"] { flex: 1 1 120px; }
    .add label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    .owners { border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 8px 0 8px 24px; text-align: right; font-weight: normal; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners thead th { color: #666; border-bottom: 1px solid #ddd; }
    .owners .overdue { color: #c00; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 24px 0 12px; }
    .sort a { display: flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 6px; color: inherit; text-decoration: none; }
    .sort a:hover { text-decoration: underline; }
    .sort a[aria-current] { background: #222; color: #fff; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 10px 0; border-top: 1px solid #eee; }
    li form { margin: 0; }
    li button { padding: 0; }
    .details { display: flex; flex-wrap: wrap; gap: 4px 16px; min-width: 0; overflow-wrap: anywhere; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .due { white-space: nowrap; }
    @media (max-width: 480px) {
      body { margin: 24px 20px; }
      .add [name="title"], .add [name="owner"], .add label, .add button { flex: 1 1 100%; }
      .add [name="due"], .add select { flex: 1; }
      .details { flex-direction: column; }
      .sort span { flex-basis: 100%; }
    }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <label>Due <input type="date" name="due"></label>
    <select name="priority" aria-label="Priority">${options}</select>
    <button>Add</button>
  </form>
  ${ownerTable(tasks)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
