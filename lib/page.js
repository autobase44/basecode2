const {
  DEFAULT_SORT, PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS, filterTasks, ownerKey, ownerSummary, sortTasks, summary,
} = require('./tasks');

const NO_OWNER = 'No owner';

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** An address with the given choices, leaving out the ones not made. */
function address(path, choices) {
  const query = new URLSearchParams(Object.entries(choices).filter(([, value]) => value !== undefined)).toString();
  return query ? `${path}?${query}` : path;
}

const link = (href, label, current) => `<a href="${escape(href)}"${current ? ' aria-current="true"' : ''}>${escape(label)}</a>`;

function sortLinks(current, filters) {
  return Object.keys(SORT_LABELS)
    .map((sort) => link(address('/', { sort, ...filters }), SORT_LABELS[sort], sort === current)).join('');
}

function ownerLinks(tasks, filters) {
  const everyone = link(address('/', { ...filters, owner: undefined }), 'Everyone', filters.owner === undefined);
  return everyone + ownerSummary(tasks).map(({ owner }) => link(
    address('/', { ...filters, owner }), owner || NO_OWNER, filters.owner !== undefined && ownerKey(owner) === ownerKey(filters.owner),
  )).join('');
}

function statusLinks(filters) {
  return Object.keys(STATUS_LABELS).map((status) => link(
    address('/', { ...filters, status: status === 'all' ? undefined : status }), STATUS_LABELS[status], status === (filters.status || 'all'),
  )).join('');
}

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || NO_OWNER)}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function row(task, filters) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="${escape(address(`/tasks/${task.id}/toggle`, filters))}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
    </li>`;
}

function renderPage(tasks, sort = DEFAULT_SORT, filters = {}) {
  const shown = filterTasks(tasks, filters);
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
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .sort, .filter { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 20px; }
    .filter { margin-top: 8px; }
    .sort a, .filter a { padding: 6px 10px; border-radius: 4px; color: inherit; }
    .sort a[aria-current], .filter a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    .owners { margin-top: 20px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 4px 16px 4px 0; text-align: right; overflow-wrap: anywhere; }
    .owners th:first-child { text-align: left; }
    .owners thead th { font-weight: normal; overflow-wrap: normal; }
    .owners .overdue { color: #b00020; font-weight: bold; }
    @media (max-width: 700px) {
      li { flex-wrap: wrap; row-gap: 2px; }
      .title { flex: 1 0 calc(100% - 60px); }
      .sort span, .filter span { flex-basis: 100%; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="${escape(address('/tasks', filters))}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sortLinks(sort, filters)}</nav>
  <nav class="filter" aria-label="Filter by owner"><span>Owner</span>${ownerLinks(tasks, filters)}</nav>
  <nav class="filter" aria-label="Filter by status"><span>Status</span>${statusLinks(filters)}</nav>
  ${shown.length ? ownerTable(shown) : '<p>No tasks match these filters.</p>'}
  <ul>${sortTasks(shown, sort).map((task) => row(task, filters)).join('')}</ul>
</body>
</html>`;
}

module.exports = { address, renderPage };
