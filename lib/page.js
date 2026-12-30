const { PRIORITY_LABELS, SORTS, DEFAULT_SORT, STATUSES, sortTasks, filterTasks, ownerSummary, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The address of `path` with the active filters, so links and forms keep them. */
function withFilters(path, { owner, status }, extra = {}) {
  const query = new URLSearchParams(extra);
  if (owner) query.set('owner', owner);
  if (status && status !== 'all') query.set('status', status);
  return query.size ? `${path}?${query}` : path;
}

const option = (value, label, chosen) => `<option value="${escape(value)}"${value === chosen ? ' selected' : ''}>${escape(label)}</option>`;

function ownerTable(owners) {
  const rows = owners.map(({ name, open, done, overdue }) => `<tr><th scope="row">${escape(name)}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function row(task, filters) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="${escape(withFilters(`/tasks/${task.id}/toggle`, filters))}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
    </li>`;
}

function renderPage(tasks, { sort = DEFAULT_SORT, owner = '', status = 'all' } = {}) {
  const filters = { owner, status };
  const shown = filterTasks(tasks, filters);
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sorts = Object.entries(SORTS)
    .map(([value, label]) => `<a href="${escape(withFilters('/', filters, { sort: value }))}"${value === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  const owners = ownerSummary(tasks).map(({ key, name }) => option(key, name, owner)).join('');
  const statuses = Object.entries(STATUSES).map(([value, label]) => option(value, label, status)).join('');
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
    .sort { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 24px; }
    .sort a { color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px 12px; margin: 12px 0 20px; }
    .filters a { color: inherit; }
    .filters select { max-width: 160px; }
    .owners { border-collapse: collapse; }
    .owners th, .owners td { padding: 4px 16px 4px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: red; }
    @media (max-width: 480px) {
      li { flex-wrap: wrap; gap: 2px 12px; }
      li .title { flex: 1 0 calc(100% - 60px); }
      li .owner { margin-left: 38px; }
      li .owner:empty { margin-left: 26px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="${escape(withFilters('/tasks', filters))}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sorts}</nav>
  <form class="filters" action="/" aria-label="Filter tasks">
    <label>Owner <select name="owner" onchange="this.form.submit()">${option('', 'Everyone', owner)}${owners}</select></label>
    <label>Status <select name="status" onchange="this.form.submit()">${statuses}</select></label>
    <noscript><button>Filter</button></noscript>
    ${owner || status !== 'all' ? '<a href="/">Clear filters</a>' : ''}
  </form>
  ${shown.length ? `${ownerTable(ownerSummary(shown))}
  <ul>${sortTasks(shown, sort).map((task) => row(task, filters)).join('')}</ul>` : `<p>${tasks.length ? 'No tasks match these filters.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withFilters };
