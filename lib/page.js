const { NO_OWNER, PRIORITY_LABELS, SORTS, STATUSES, filterTasks, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The active filters as a query string, so links and forms keep them. */
function filterQuery({ owner, status }) {
  const query = new URLSearchParams(Object.entries({ owner, status }).filter(([, value]) => value)).toString();
  return query && `?${query}`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`;

function filterForm(tasks, { owner, status }) {
  const owners = ownerSummary(tasks).map((entry) => option(entry.owner || NO_OWNER, entry.owner || 'No owner', owner));
  const statuses = Object.entries(STATUSES).map(([value, label]) => option(value, label, status));
  return `<form class="filters" action="/" aria-label="Filter tasks">
    <select name="owner" aria-label="Owner">${option('', 'All owners', owner)}${owners.join('')}</select>
    <select name="status" aria-label="Status">${option('', 'Any status', status)}${statuses.join('')}</select>
    <button>Filter</button>
    ${owner || status ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function row(task, query) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle${escape(query)}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="details">
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<time datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
      </span>
    </li>`;
}

function renderPage(tasks, { sort = 'priority', owner = '', status = '' } = {}) {
  const query = filterQuery({ owner, status });
  const shown = filterTasks(tasks, { owner, status });
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sorts = Object.entries(SORTS)
    .map(([key, label]) => `<a href="/?sort=${key}${escape(query.replace('?', '&'))}"${key === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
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
    .p5, .overdue { color: red; }
    .filters { margin-top: 16px; }
    .filters a { color: inherit; }
    .owners { margin-top: 16px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 3px 16px 3px 0; text-align: right; }
    .owners th:first-child { text-align: left; }
    .owners th { font-weight: normal; }
    .owners thead th { color: #666; }
    .details, .sort { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; }
    .sort { margin-top: 16px; }
    time { white-space: nowrap; }
    .sort a { color: inherit; padding: 4px 0; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    @media (max-width: 600px) {
      li { flex-wrap: wrap; row-gap: 2px; }
      .title { flex: 1 0 70%; }
      .details { flex-basis: 100%; padding-left: 36px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks${escape(query)}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, { owner, status })}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sorts}</nav>
  ${shown.length ? ownerTable(shown) : '<p>No tasks match these filters.</p>'}
  <ul>${sortTasks(shown, sort).map((task) => row(task, query)).join('')}</ul>
</body>
</html>`;
}

module.exports = { filterQuery, renderPage };
