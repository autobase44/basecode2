const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>${task.due ? `
      <time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
    </li>`;
}

function ownerTable(tasks, today) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks, today).map(({ owner, open, done, overdue }) => `
      <tr><th scope="row">${owner ? escape(owner) : 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}
    </tbody>
  </table>`;
}

const utcToday = () => new Date().toISOString().slice(0, 10);

/** Every count on the page covers exactly the tasks passed in, so pass the ones to show. */
function renderPage(tasks, sort = DEFAULT_SORT, today = utcToday()) {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sorts = Object.entries(SORTS)
    .map(([value, label]) => `<a href="/?sort=${value}"${value === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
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
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .owners { margin-top: 16px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 4px 12px 4px 0; text-align: right; }
    .owners th:first-child { text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    .owners thead th, .owners thead th:first-child { font-weight: bold; border-bottom: 1px solid #ddd; }
    .owners .overdue { color: #b00020; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 16px; }
    .sort a { padding: 6px 10px; color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; background: #eee; border-radius: 4px; }
    @media (max-width: 600px) {
      li { flex-wrap: wrap; row-gap: 2px; }
      .title { flex: 1 0 calc(100% - 48px); }
      .sort { gap: 4px 0; }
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
  ${ownerTable(tasks, today)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sorts}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
