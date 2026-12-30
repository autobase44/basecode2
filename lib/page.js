const {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, filterTasks, ownerSummary, sortTasks, summary,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDue = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** A path that keeps the active filters, so following it doesn't lose them. */
function withFilter(path, filter, extra = {}) {
  const query = new URLSearchParams({ ...filter, ...extra }).toString();
  return query ? `${path}?${query}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

function ownerRow({ owner, open, done, overdue }) {
  return `<tr><th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`;
}

function row(task, filter) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="${escape(withFilter(`/tasks/${task.id}/toggle`, filter))}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      ${task.due ? `<span class="due">Due <time datetime="${escape(task.due)}">${formatDue(task.due)}</time></span>` : ''}
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks, sort = DEFAULT_SORT, filter = {}) {
  const shown = filterTasks(tasks, filter);
  const counts = summary(tasks);
  const priorities = (selected) => Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => option(value, PRIORITY_LABELS[value], value === selected)).join('');
  const owners = ownerSummary(tasks).map(({ key, owner }) => option(key, owner || 'No owner', key === filter.owner)).join('');
  const sorts = Object.keys(SORT_LABELS)
    .map((value) => `<a href="${escape(withFilter('/', filter, { sort: value }))}"${value === sort ? ' aria-current="true"' : ''}>${SORT_LABELS[value]}</a>`).join('');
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
    .filter { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 20px; }
    .filter a { color: inherit; }
    .owners { border-collapse: collapse; margin-top: 20px; }
    .owners th, .owners td { padding: 4px 20px 4px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { text-align: left; }
    .owners tbody th { font-weight: normal; overflow-wrap: anywhere; }
    .owners .overdue { color: red; }
    label { white-space: nowrap; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 20px; }
    .sort a { color: inherit; padding: 6px 0; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    @media (max-width: 600px) {
      li { flex-wrap: wrap; gap: 2px 12px; position: relative; padding-left: 40px; }
      li form { position: absolute; left: 0; }
      li button { width: 28px; padding-inline: 0; }
      .title { flex: 1 0 100%; }
      .owner:empty { display: none; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="${escape(withFilter('/tasks', filter))}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <label>Due <input type="date" name="due"></label>
    <select name="priority">${priorities('3')}</select>
    <button>Add</button>
  </form>
  <form class="filter" method="get" action="/" aria-label="Filter tasks">
    <span>Show</span>
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners')}${owners}</select>
    <select name="priority" aria-label="Filter by priority">${option('', 'All priorities')}${priorities(filter.priority)}</select>
    <button>Filter</button>
    ${filter.owner || filter.priority ? '<a href="/">Clear</a>' : ''}
  </form>
  ${shown.length ? `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${ownerSummary(shown).map(ownerRow).join('')}</tbody>
  </table>` : '<p>No tasks to show.</p>'}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sorts}</nav>
  <ul>${sortTasks(shown, sort).map((task) => row(task, filter)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage, withFilter };
