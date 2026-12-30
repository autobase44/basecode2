const {
  DEFAULT_SORT, DEFAULT_STATUS, PRIORITY_LABELS, SORT_LABELS, STATUS_LABELS,
  filterTasks, listOwners, ownerSummary, sortTasks, summary,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** The filters as a query string, '' when none is set. A sort is added only when one is being chosen. */
function filterQuery({ owner, status = DEFAULT_STATUS }, sort) {
  const query = new URLSearchParams();
  if (status !== DEFAULT_STATUS) query.set('status', status);
  if (owner !== undefined) query.set('owner', owner);
  if (sort) query.set('sort', sort);
  return query.size ? `?${query}` : '';
}

const ownerLabel = (owner) => owner || 'No owner';

const link = (query, label, current) => `<a href="/${escape(query)}"${current ? ' aria-current="true"' : ''}>${escape(label)}</a>`;

const choices = (name, label, links) => `<nav class="choices" aria-label="${name}"><span>${label}</span>${links.join('')}</nav>`;

function filterNavs(tasks, sort, filters) {
  const { owner: chosen, status: chosenStatus = DEFAULT_STATUS } = filters;
  const statuses = Object.keys(STATUS_LABELS)
    .map((status) => link(filterQuery({ ...filters, status }), STATUS_LABELS[status], status === chosenStatus));
  const owners = [undefined, ...listOwners(tasks)]
    .map((owner) => link(filterQuery({ ...filters, owner }), owner === undefined ? 'Everyone' : ownerLabel(owner), owner === chosen));
  const sorts = Object.keys(SORT_LABELS)
    .map((key) => link(filterQuery(filters, key), SORT_LABELS[key], key === sort));
  return [
    choices('Filter by status', 'Status', statuses),
    choices('Filter by owner', 'Owner', owners),
    choices('Sort tasks', 'Sort by', sorts),
  ].join('\n  ');
}

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(ownerLabel(owner))}</th>`
    + `<td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function row(task, query) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle${escape(query)}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <div class="details">
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
      </div>
    </li>`;
}

function renderPage(tasks, sort = DEFAULT_SORT, filters = {}) {
  const counts = summary(tasks);
  const shown = filterTasks(tasks, filters);
  const query = filterQuery(filters);
  const list = `${ownerTable(shown)}
  <ul>${sortTasks(shown, sort).map((task) => row(task, query)).join('')}</ul>`;
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 800px; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0 0 24px; }
    /* 44px is the smallest size that is easy to tap. */
    button, input, select, .choices a { min-width: 44px; min-height: 44px; font: inherit; border-radius: 6px; }
    button, input, select { margin: 0; padding: 8px 12px; border: 1px solid #888; background: #fff; color: inherit; }
    button { background: #eee; cursor: pointer; }
    .add { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
    .add [name="title"] { flex: 1 1 180px; }
    .add [name="owner"] { flex: 0 1 140px; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 8px 20px; }
    .choices { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .choices span { min-width: 60px; }
    .choices a { display: inline-flex; align-items: center; justify-content: center; max-width: 100%; padding: 8px 12px; color: inherit; overflow-wrap: anywhere; }
    .choices a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    .owners { margin: 24px 0; border-collapse: collapse; }
    .owners th, .owners td { padding: 8px 0 8px 24px; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners tr { border-bottom: 1px solid #ddd; }
    .overdue { color: #c00; font-weight: bold; }
    .empty { margin-top: 24px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 44px 1fr 120px 80px 150px; align-items: center; column-gap: 16px; padding: 8px 0; border-bottom: 1px solid #ddd; }
    li form { margin: 0; }
    li button { width: 44px; padding: 0; }
    .details { display: contents; }
    .title, .owner { min-width: 0; overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 700px) {
      body { margin: 24px 16px; }
      .add { display: grid; grid-template-columns: 1fr 1fr; }
      .add [name="title"], .add label, .add button { grid-column: 1 / -1; }
      .add input, .add select { width: 100%; min-width: 0; }
      .choices { margin-bottom: 16px; }
      .choices span { flex-basis: 100%; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-left: 12px; }
      li { grid-template-columns: 44px 1fr; column-gap: 12px; padding: 12px 0; }
      li form { grid-row: 1 / 3; align-self: start; }
      .details { display: flex; flex-wrap: wrap; gap: 0 12px; }
      .owner:empty { display: none; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks${escape(query)}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterNavs(tasks, sort, filters)}
  ${shown.length ? list : '<p class="empty">No tasks match these filters.</p>'}
</body>
</html>`;
}

module.exports = { filterQuery, renderPage };
