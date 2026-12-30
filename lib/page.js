const { PRIORITY_LABELS, SORTS, STATUSES, filterTasks, ownerSummary, ownersOf, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDue = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      <span class="due">${task.due ? `Due ${formatDue(task.due)}` : ''}</span>
    </li>`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`;

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td>
    </tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function renderPage(tasks, { sort = 'priority', owner = '', status = 'all' } = {}) {
  const shown = filterTasks(tasks, { owner, status });
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortOptions = Object.entries(SORTS)
    .map(([value, { label }]) => option(value, label, sort)).join('');
  const ownerOptions = [option('', 'Everyone', owner), ...ownersOf(tasks).map((name) => option(name, name, owner))].join('');
  const statusOptions = Object.entries(STATUSES)
    .map(([value, { label }]) => option(value, label, status)).join('');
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
    .p5 { color: red; }
    .view { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 20px; }
    .view form { display: flex; flex-wrap: wrap; gap: 8px 16px; }
    .view select { max-width: 160px; }
    .owners { border-collapse: collapse; margin-top: 16px; font-size: 14px; }
    .owners th, .owners td { padding: 3px 16px 3px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: #c00; font-weight: bold; }
    @media (max-width: 600px) {
      li { display: grid; grid-template-columns: 32px auto auto 1fr; gap: 2px 12px; }
      li .title { grid-column: 2 / -1; }
      li .owner { grid-column: 2; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <div class="view">
  <form method="post" action="/filter">
    <label>Owner <select name="owner" autocomplete="off" onchange="this.form.submit()">${ownerOptions}</select></label>
    <label>Status <select name="status" autocomplete="off" onchange="this.form.submit()">${statusOptions}</select></label>
    <noscript><button>Filter</button></noscript>
  </form>
  <form method="post" action="/sort">
    <label>Sort by <select name="sort" autocomplete="off" onchange="this.form.submit()">${sortOptions}</select></label>
    <noscript><button>Sort</button></noscript>
  </form>
  </div>
  ${shown.length ? `${ownerTable(shown)}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>` : '<p>No tasks to show.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
