const {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, sortTasks, filterTasks, ownerSummary, summary,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta">
        ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<span class="due">Due <time datetime="${task.due}">${formatDate(task.due)}</time></span>` : ''}
      </span>
    </li>`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

function ownerTable(tasks, today) {
  const rows = ownerSummary(tasks, today).map(({ owner, open, done, overdue }) => (
    `<tr><th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`));
  return `<table aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

/** `owner` is an owner key from ownerSummary, or undefined for everyone. */
function renderPage(tasks, { sort = DEFAULT_SORT, owner, status = 'all', today } = {}) {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortOptions = Object.keys(SORT_LABELS)
    .map((value) => `<option value="${value}"${value === sort ? ' selected' : ''}>${SORT_LABELS[value]}</option>`).join('');
  const owners = ownerSummary(tasks, today);
  // The saved owner may have no tasks any more.
  const chosen = owners.find((entry) => entry.key === owner);
  const shown = filterTasks(tasks, { owner: chosen?.key, status }, today);
  // The = keeps "No owner" (=) apart from "Everyone" (empty).
  const ownerOptions = option('', 'Everyone', !chosen)
    + owners.map((entry) => option(`=${entry.key}`, entry.owner || 'No owner', entry === chosen)).join('');
  const statusOptions = Object.keys(STATUS_LABELS)
    .map((value) => option(value, STATUS_LABELS[value], value === status)).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0 0 24px; }
    /* 44px is a comfortable tap target. A 16px font stops iOS zooming in on focus. */
    input, select, button { min-height: 44px; min-width: 44px; margin: 0; padding: 8px 12px; font: inherit; }
    button { cursor: pointer; touch-action: manipulation; }
    form, label, .view { display: flex; align-items: center; }
    form { flex-wrap: wrap; gap: 12px; }
    label { gap: 8px; white-space: nowrap; }
    .view { flex-wrap: wrap; gap: 12px 24px; margin: 24px 0; }
    select { max-width: 240px; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 4px 16px; padding: 8px 0; border-top: 1px solid #e5e5e5; }
    li button { width: 44px; padding: 0; }
    .title { overflow-wrap: anywhere; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 16px; }
    table { border-collapse: collapse; }
    th, td { padding: 8px 0 8px 24px; text-align: right; font-variant-numeric: tabular-nums; }
    th:first-child { padding-left: 0; text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    thead th, thead th:first-child { font-weight: 600; border-bottom: 1px solid #ccc; }
    .overdue { color: red; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 480px) {
      body { margin: 24px 16px; }
      .add > *, .view form, .view label { flex: 1 1 0; min-width: 0; }
      .add [name="title"], .add label, .view form { flex-basis: 100%; }
      label > * { flex: 1; min-width: 0; max-width: none; }
      /* Labels go above the menus, so a choice like "Everyone" is not cut off. */
      .view label { flex-direction: column; align-items: stretch; gap: 4px; }
      .view select { flex: none; }
      table { width: 100%; }
      th, td { padding-left: 12px; }
      /* The details go under the title, both beside the button. */
      li { display: grid; grid-template-columns: 44px 1fr; padding: 12px 0; }
      li form { grid-row: span 2; }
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
  <div class="view">
    <form method="post" action="/sort">
      <label>Sort by <select name="sort" autocomplete="off" onchange="this.form.submit()">${sortOptions}</select></label>
      <noscript><button>Sort</button></noscript>
    </form>
    <form method="post" action="/filter">
      <label>Show <select name="owner" autocomplete="off" onchange="this.form.submit()">${ownerOptions}</select></label>
      <label>Status <select name="status" autocomplete="off" onchange="this.form.submit()">${statusOptions}</select></label>
      <noscript><button>Filter</button></noscript>
    </form>
  </div>
  ${shown.length ? ownerTable(shown, today) : '<p>No tasks match these filters.</p>'}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
