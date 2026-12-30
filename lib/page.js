const { PRIORITY_LABELS, SORTS, sortTasks, summary, ownerSummary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
    </li>`;
}

function ownerTable(tasks) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner) || 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/** `tasks` are the tasks to show: the list and every count on the page come from them. */
function renderPage(tasks, sort = 'priority') {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sorts = Object.keys(SORTS)
    .map((key) => `<a href="/?sort=${key}"${key === sort ? ' aria-current="true"' : ''}>${SORTS[key]}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 880px; margin: 40px auto; padding: 0 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0; }
    input, select, button { min-height: 44px; font: inherit; }
    input, select { padding: 8px 12px; }
    button { min-width: 44px; padding: 8px 16px; cursor: pointer; }
    .add { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0 32px; }
    .add [name="title"] { flex: 1 1 200px; min-width: 0; }
    .add [name="owner"] { flex: 0 1 140px; min-width: 0; }
    .add label { display: flex; align-items: center; gap: 8px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 10px 0; border-top: 1px solid #e5e5e5; }
    li form { margin: 0; }
    li button { padding: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .owners { border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: #c00; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; margin: 24px 0 8px; }
    .sort a { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; padding: 0 10px; color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    @media (max-width: 600px) {
      body { margin: 24px auto; padding: 0 20px; }
      .add > *, .add [name] { flex: 1 1 100%; }
      .add label [name] { flex: 1; min-width: 0; }
      li { flex-wrap: wrap; gap: 2px 12px; position: relative; min-height: 68px; padding: 12px 0 12px 60px; }
      li form { position: absolute; left: 0; top: 12px; }
      .title { flex: 0 0 100%; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <label>Due <input type="date" name="due"></label>
    <select name="priority">${options}</select>
    <button>Add</button>
  </form>
  ${ownerTable(tasks)}
  <nav class="sort" aria-label="Sort tasks">Sort by ${sorts}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
