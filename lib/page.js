const { PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, sortTasks, summary, ownerSummary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function sortLinks(current) {
  return Object.entries(SORT_LABELS)
    .map(([value, label]) => `<a href="/?sort=${value}"${value === current ? ' aria-current="true"' : ''}>${label}</a>`).join('');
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
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 960px; margin: 40px auto; padding: 0 32px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0; }
    /* Controls are at least 44px so they are easy to tap; 16px text stops phones zooming in on a field. */
    button, input, select { min-height: 44px; padding: 8px 12px; border: 1px solid #767676; border-radius: 6px; background: #fff; color: inherit; font: inherit; font-size: 16px; }
    button { min-width: 44px; background: #f0f0f0; cursor: pointer; }
    .add { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 24px; }
    .add input[name="title"] { flex: 1 1 200px; min-width: 0; }
    .add input[name="owner"] { flex: 0 1 160px; min-width: 0; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 8px 20px; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 24px; }
    .sort a { display: flex; align-items: center; min-height: 44px; padding: 8px 12px; border-radius: 6px; color: inherit; }
    .sort a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    .owners { border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    .owners th, .owners td { padding: 8px 24px 8px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: #b00020; font-weight: bold; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-top: 1px solid #e5e5e5; }
    li form { margin: 0; }
    li button { width: 44px; padding: 0; }
    .task { display: flex; flex-wrap: wrap; gap: 4px 16px; min-width: 0; }
    .title { overflow-wrap: anywhere; }
    .details { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { white-space: nowrap; }
    @media (max-width: 600px) {
      body { margin: 24px auto; padding: 0 20px; }
      .add input[name="title"], .add input[name="owner"], .add select, .add label, .add button { flex: 1 1 100%; }
      .add input[name="due"] { flex: 1; min-width: 0; }
      .sort span { flex-basis: 100%; }
      .task { flex-direction: column; }
      .details { gap: 4px 12px; }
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
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort)}</nav>
  ${ownerTable(tasks)}
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
