const {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, sortTasks, summary, filterTasks, ownerSummary,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const dueLabel = (due) => `<time class="due" datetime="${due}">Due ${dayFormat.format(new Date(`${due}T00:00:00Z`))}</time>`;

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? dueLabel(task.due) : ''}
    </li>`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

function filterForm(owners, owner, status) {
  const ownerOptions = [option('', 'Everyone', !owner), ...owners.map(({ value, name }) => option(value, name, value === owner))];
  const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => option(value, label, value === status));
  return `<form class="filters" method="post" action="/filter" role="group" aria-label="Filter tasks">
    <label>Owner <select name="owner" autocomplete="off" onchange="this.form.submit()">${ownerOptions.join('')}</select></label>
    <label>Status <select name="status" autocomplete="off" onchange="this.form.submit()">${statusOptions.join('')}</select></label>
    <noscript><button>Filter</button></noscript>
  </form>`;
}

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ name, open, done, overdue }) => `<tr>
      <th scope="row">${escape(name)}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function renderPage(tasks, { sort = DEFAULT_SORT, owner = '', status = 'all' } = {}) {
  const owners = ownerSummary(tasks);
  // A saved owner may have no tasks any more, for example after a restart.
  const shownOwner = owners.some(({ value }) => value === owner) ? owner : '';
  const shown = filterTasks(tasks, { owner: shownOwner, status });
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortButtons = Object.entries(SORT_LABELS)
    .map(([value, label]) => `<button name="by" value="${value}" aria-pressed="${value === sort}">${label}</button>`).join('\n    ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    :root { --control: 36px; }
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0 0 24px; }
    button, input, select { box-sizing: border-box; min-height: var(--control); margin: 0; padding: 0 12px; font: inherit; }
    button { min-width: var(--control); }
    select, label { min-width: 0; max-width: 100%; }
    label { display: flex; align-items: center; gap: 8px; }
    .add, .sort, .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 24px; }
    .sort { margin-bottom: 12px; }
    .sort [aria-pressed="true"] { background: #222; color: #fff; }
    .filters { column-gap: 24px; }
    .owners { border-collapse: collapse; margin: 0 0 24px; font-size: 14px; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: red; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 6px 0; }
    li form { margin: 0; }
    li button { width: var(--control); padding: 0; }
    .title { min-width: 0; overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    /* 44px is the smallest comfortable tap target. */
    @media (max-width: 720px), (pointer: coarse) {
      :root { --control: 44px; }
    }
    @media (max-width: 720px) {
      body { margin: 24px 16px; }
      .add input:not([type="date"]), .add button, .sort span { flex: 1 0 100%; }
      .add select, .add label, .add [type="date"] { flex: 1 0 auto; }
      .sort button { flex: 1; }
      .filters { column-gap: 12px; }
      .filters label, .filters select { flex: 1 1 auto; }
      li {
        position: relative; box-sizing: border-box; min-height: calc(var(--control) + 20px);
        flex-wrap: wrap; align-content: center; gap: 2px 12px; padding: 10px 0 10px calc(var(--control) + 12px);
      }
      li form { position: absolute; top: 10px; left: 0; }
      .title { flex: 1 0 100%; }
      .owner:empty { display: none; }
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
  <form class="sort" method="post" action="/sort" role="group" aria-label="Sort tasks">
    <span>Sort by</span>
    ${sortButtons}
  </form>
  ${filterForm(owners, shownOwner, status)}
  ${shown.length ? `${ownerTable(shown)}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>` : '<p>No tasks match these filters.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
