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
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    li button { width: 27px; padding-inline: 0; }
    form + form { margin-top: 16px; }
    .meta { display: flex; gap: 12px; }
    table { border-collapse: collapse; margin-top: 20px; }
    th, td { padding: 4px 16px 4px 0; text-align: right; font-variant-numeric: tabular-nums; }
    th:first-child { text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    thead th, thead th:first-child { font-weight: 600; border-bottom: 1px solid #ccc; }
    .overdue { color: red; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 480px) {
      li { flex-wrap: wrap; row-gap: 2px; }
      li .title { flex: 1; }
      li .meta { flex-basis: 100%; margin-left: 39px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <form method="post" action="/sort">
    <label>Sort by <select name="sort" autocomplete="off" onchange="this.form.submit()">${sortOptions}</select></label>
    <noscript><button>Sort</button></noscript>
  </form>
  <form method="post" action="/filter">
    <label>Show <select name="owner" autocomplete="off" onchange="this.form.submit()">${ownerOptions}</select></label>
    <label>Status <select name="status" autocomplete="off" onchange="this.form.submit()">${statusOptions}</select></label>
    <noscript><button>Filter</button></noscript>
  </form>
  ${shown.length ? ownerTable(shown, today) : '<p>No tasks match these filters.</p>'}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
