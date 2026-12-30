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
    :root { --control: 36px; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    input, select, button { font: inherit; min-height: var(--control); margin: 0; padding: 4px 10px; }
    button { min-width: var(--control); padding-inline: 16px; cursor: pointer; touch-action: manipulation; }
    form { margin: 0; }
    label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    .add, .filter, .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 24px; }
    .filter a, .sort a { display: inline-flex; align-items: center; justify-content: center; min-width: var(--control); min-height: var(--control); color: inherit; }
    .sort { column-gap: 16px; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .owners { border-collapse: collapse; margin-top: 24px; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:last-child, .owners td:last-child { padding-right: 0; }
    .owners th:first-child { text-align: left; }
    .owners tbody th { font-weight: normal; overflow-wrap: anywhere; }
    .owners .overdue { color: red; }
    ul { list-style: none; margin: 12px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 10px 0; border-top: 1px solid #ddd; }
    li button { width: var(--control); padding: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    /* Fingers need at least 44px, on narrow screens and on any touch screen. */
    @media (max-width: 700px), (pointer: coarse) {
      :root { --control: 44px; }
    }
    @media (max-width: 700px) {
      body { margin: 24px 20px; }
      .add > input { flex: 1 0 100%; min-width: 0; }
      .add label, .add select { flex: 1 1 0; min-width: 0; }
      .add label { flex-grow: 2; }
      .add label input { flex: 1; min-width: 0; }
      .add button, .filter span { flex: 1 0 100%; }
      .filter span { margin-bottom: -8px; }
      .filter select { flex: 1 0 calc(50% - 6px); min-width: 0; width: 0; padding-inline: 6px; }
      .filter button { flex: 1; }
      .filter a { padding-inline: 16px; }
      .owners th, .owners td { padding-right: 16px; }
      li { flex-wrap: wrap; align-content: center; gap: 2px 12px; position: relative; min-height: 68px; padding: 12px 0 12px 60px; }
      li form { position: absolute; left: 0; top: 12px; }
      .title { flex: 1 0 100%; }
      .owner:empty { display: none; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="${escape(withFilter('/tasks', filter))}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <label>Due <input type="date" name="due"></label>
    <select name="priority" aria-label="Priority">${priorities('3')}</select>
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
