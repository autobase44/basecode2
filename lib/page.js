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
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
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
    :root { --tap: 36px; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.5; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0; }
    input, select, button { font: inherit; min-height: var(--tap); padding: 4px 12px; border: 1px solid #888; border-radius: 4px; background: #fff; color: inherit; }
    button { min-width: var(--tap); background: #eee; cursor: pointer; }
    .add { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 4px 20px; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 10px 0; border-top: 1px solid #ddd; }
    li form { margin: 0; }
    li button { display: block; padding: 0; }
    .title, .owner { overflow-wrap: anywhere; }
    .owner:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .choices { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
    .choices span { min-width: 64px; }
    .choices a { display: flex; align-items: center; justify-content: center; min-width: var(--tap); min-height: var(--tap); padding: 4px 12px; border-radius: 4px; color: inherit; overflow-wrap: anywhere; }
    .choices a[aria-current] { background: #222; color: #fff; text-decoration: none; }
    .choices ~ p { margin-top: 24px; }
    .owners { margin-top: 24px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 6px 0 6px 24px; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners thead { border-bottom: 1px solid #ccc; }
    .overdue { color: #c00; font-weight: bold; }
    @media (max-width: 700px), (pointer: coarse) {
      :root { --tap: 44px; }
    }
    @media (max-width: 700px) {
      body { margin: 24px 16px; }
      .add input { flex: 1; min-width: 0; }
      .add [name=title], .add label, .add button { flex: 1 0 100%; }
      li { position: relative; flex-wrap: wrap; gap: 2px 12px; padding: 12px 0 12px 60px; }
      li form { position: absolute; top: 14px; left: 0; }
      .title { flex: 1 0 100%; }
      .choices { margin-top: 16px; }
      .choices span { flex-basis: 100%; margin-bottom: -4px; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-left: 12px; }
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
  ${shown.length ? list : '<p>No tasks match these filters.</p>'}
</body>
</html>`;
}

module.exports = { filterQuery, renderPage };
