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
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0; }
    /* 44px is the smallest comfortable tap target; 16px text stops iOS zooming in on focus. */
    button, input, select {
      box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0; padding: 8px 12px;
      font: inherit; font-size: 16px; color: inherit; background: #fff; border: 1px solid #767676; border-radius: 6px;
    }
    button { background: #f2f2f2; cursor: pointer; }
    label { display: flex; align-items: center; gap: 8px; }
    .add, .sort, .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 24px; }
    .sort { gap: 8px; }
    .sort [aria-pressed="true"] { background: #222; color: #fff; }
    .filters { column-gap: 24px; margin-top: 12px; }
    .filters + p { margin-top: 24px; }
    .owners { border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; }
    .owners th:last-child, .owners td:last-child { padding-right: 0; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: red; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 8px 0; }
    li + li { border-top: 1px solid #e5e5e5; }
    li button { width: 44px; padding: 0; }
    .title { overflow-wrap: anywhere; }
    .due { white-space: nowrap; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 600px) {
      body { margin: 24px 16px; }
      .add [name="title"], .sort span { flex: 1 0 100%; }
      .add [name="owner"], .add [name="priority"] { flex: 1 1 40%; min-width: 0; }
      .add label { flex: 1 0 60%; }
      .add label input { flex: 1; min-width: 0; }
      .sort button { flex: 1 0 auto; padding: 8px; }
      .filters { column-gap: 12px; }
      .filters > label { flex: 1 1 0; min-width: 0; flex-direction: column; align-items: stretch; gap: 4px; }
      .filters select { width: 100%; }
      /* The button sits beside both lines of the row: the title, then its details. */
      li { position: relative; flex-wrap: wrap; align-content: center; gap: 4px 12px; min-height: 44px; padding: 12px 0 12px 56px; }
      li form { position: absolute; top: 12px; left: 0; }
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
