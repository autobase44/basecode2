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
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <div class="details">
          <span class="owner">${escape(task.owner)}</span>
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
          ${task.due ? `<time class="due" datetime="${task.due}">Due ${formatDate(task.due)}</time>` : ''}
        </div>
      </div>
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
    * { box-sizing: border-box; }
    :root { --control: 36px; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; margin: 40px; max-width: 800px; color: #222; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0; }
    input, select, button { font: inherit; min-height: var(--control); min-width: 0; margin: 0; padding: 4px 10px; }
    label { display: flex; align-items: center; gap: 8px; }
    .add, .sort, .filters { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .add { margin: 24px 0; }
    .add button { padding: 4px 20px; }
    .add input:not([type]) { flex: 1 1 150px; }
    .sort { gap: 0 16px; }
    .sort a { display: inline-flex; align-items: center; min-height: var(--control); color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; }
    .filters { gap: 8px 20px; margin-top: 8px; }
    .owners { border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    .owners th, .owners td { padding: 4px 20px 4px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: red; }
    .empty { margin-top: 24px; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid #e5e5e5; }
    li form { flex: none; }
    li button { width: var(--control); height: var(--control); padding: 0; }
    .task { display: flex; flex-wrap: wrap; gap: 2px 16px; min-width: 0; overflow-wrap: anywhere; }
    .details { display: flex; flex-wrap: wrap; gap: 2px 16px; }
    .details span:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    /* 44px is the smallest comfortable tap target. */
    @media (max-width: 700px), (pointer: coarse) {
      :root { --control: 44px; }
    }
    @media (max-width: 700px) {
      body { margin: 24px 16px; }
      .add input:not([type])[name="title"] { flex: 1 1 100%; }
      .add input:not([type])[name="owner"], .add select { flex: 1 1 40%; }
      .add label { flex: 1 1 60%; }
      .add label input, .filters select { flex: 1; }
      .filters label { flex: 1 1 140px; }
      .task { flex-direction: column; }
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
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${Object.keys(SORT_LABELS).map((value) => sortLink(value, sort)).join('')}</nav>
  ${filterForm(owners, shownOwner, status)}
  ${shown.length ? `${ownerTable(shown)}
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>` : '<p class="empty">No tasks to show.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
