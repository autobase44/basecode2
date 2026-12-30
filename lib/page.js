const {
  PRIORITY_LABELS, SORT_LABELS, DEFAULT_SORT, STATUS_LABELS, DEFAULT_STATUS, sortTasks, summary, filterTasks, ownerSummary,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const sortLink = (value, current) => `<a href="/?sort=${value}"${value === current ? ' aria-current="true"' : ''}>${SORT_LABELS[value]}</a>`;

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
    </li>`;
}

const option = (value, label, current) => `<option value="${escape(value)}"${value === current ? ' selected' : ''}>${escape(label)}</option>`;

function filterForm(owners, owner, status) {
  return `<form class="filters" action="/" aria-label="Filter tasks">
    <label>Owner <select name="owner" autocomplete="off" onchange="this.form.submit()">${option('', 'Everyone', owner)}${owners.map(({ key, name }) => option(key, name, owner)).join('')}</select></label>
    <label>Status <select name="status" autocomplete="off" onchange="this.form.submit()">${Object.keys(STATUS_LABELS).map((value) => option(value, STATUS_LABELS[value], status)).join('')}</select></label>
    <noscript><button>Filter</button></noscript>
  </form>`;
}

function ownerTable(tasks) {
  const rows = ownerSummary(tasks).map(({ name, open, done, overdue }) => `<tr><th scope="row">${escape(name)}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function renderPage(tasks, { sort = DEFAULT_SORT, owner = '', status = DEFAULT_STATUS } = {}) {
  const owners = ownerSummary(tasks);
  // A saved owner may have no tasks any more, for example after a restart.
  const shownOwner = owners.some(({ key }) => key === owner) ? owner : '';
  const shown = filterTasks(tasks, { owner: shownOwner, status });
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
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .sort { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin-top: 20px; }
    .sort a { color: inherit; padding: 4px 0; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 12px; }
    .owners { border-collapse: collapse; margin-top: 20px; font-size: 14px; }
    .owners th, .owners td { padding: 3px 16px 3px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: red; }
    @media (max-width: 600px) {
      li { flex-wrap: wrap; gap: 2px 12px; }
      li form { width: 28px; }
      li .title { flex: 1 0 calc(100% - 40px); }
      li .owner { margin-left: 40px; }
      li .owner:empty { margin-left: 28px; }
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
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${Object.keys(SORT_LABELS).map((value) => sortLink(value, sort)).join('')}</nav>
  ${filterForm(owners, shownOwner, status)}
  ${shown.length ? `${ownerTable(shown)}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>` : '<p>No tasks to show.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
