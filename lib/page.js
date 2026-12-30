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
    button, input, select { box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0; padding: 8px 12px; font: inherit; }
    button { padding: 8px 16px; cursor: pointer; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 6px 0; }
    li form { flex: none; margin: 0; }
    li button { width: 44px; padding: 0; }
    li .title, li .owner { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .add, .filters, .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }
    .add { margin: 24px 0 32px; }
    .add label, .filters label { display: flex; align-items: center; gap: 8px; }
    .sort { gap: 0 8px; }
    .sort a, .filters a { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; min-height: 44px; padding: 0 8px; box-sizing: border-box; color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .filters { margin: 12px 0 32px; }
    .filters a { padding: 0; }
    .filters select { max-width: 180px; }
    .owners { border-collapse: collapse; }
    .owners th, .owners td { padding: 8px 24px 8px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: red; }
    @media (max-width: 480px) {
      body { margin: 24px 16px; }
      .add > *, .add label input { flex: 1 1 100%; min-width: 0; }
      .sort { gap: 0 4px; }
      .filters label { display: grid; grid-template-columns: 56px 1fr; flex: 1 1 100%; }
      .filters select { max-width: none; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-right: 12px; }
      .owners th:last-child, .owners td:last-child { padding-right: 0; }
      li { position: relative; flex-wrap: wrap; align-content: center; gap: 4px 12px; min-height: 44px; padding: 10px 0 10px 60px; }
      li form { position: absolute; left: 0; top: 10px; }
      li .title { flex: 1 0 100%; }
      li .owner:empty { display: none; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="${escape(withFilters('/tasks', filters))}">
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
