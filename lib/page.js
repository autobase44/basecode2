const { PRIORITY_LABELS, SORTS, STATUSES, filterTasks, ownerSummary, ownersOf, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDue = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta"><span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      <span class="due">${task.due ? `Due ${formatDue(task.due)}` : ''}</span></span>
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
    *, ::before, ::after { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; margin: 40px; max-width: 860px; color: #222; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0; }
    form { margin: 0; }
    /* 44px is the smallest comfortable tap target; 16px text stops iOS zooming in on focus. */
    button, input, select { min-height: 44px; font: inherit; font-size: 16px; color: inherit; border: 1px solid #888; border-radius: 6px; background: #fff; }
    input, select { padding: 0 10px; min-width: 0; }
    button { min-width: 44px; padding: 0 20px; background: #f0f0f0; cursor: pointer; touch-action: manipulation; }
    label { display: flex; align-items: center; gap: 8px; }
    .add, .view, .view form { display: flex; flex-wrap: wrap; gap: 12px; }
    .add { margin-top: 24px; }
    .add [name="title"] { flex: 2 1 180px; }
    .add [name="owner"] { flex: 1 1 110px; }
    .view { gap: 12px 24px; margin-top: 24px; padding-top: 24px; border-top: 1px solid #ddd; }
    .view form { gap: 12px 24px; }
    .view select { max-width: 180px; }
    .owners { border-collapse: collapse; margin-top: 24px; font-size: 14px; }
    .owners th, .owners td { padding: 6px 24px 6px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .overdue { color: #c00; font-weight: bold; }
    .empty { margin-top: 24px; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; border-top: 1px solid #ddd; }
    li { display: grid; grid-template-columns: 44px minmax(0, 1fr) 120px 80px 150px; align-items: center; gap: 4px 16px; padding: 10px 0; border-bottom: 1px solid #ddd; }
    li button { width: 44px; padding: 0; }
    .title, .owner { overflow-wrap: anywhere; }
    .meta { display: contents; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 700px) {
      body { margin: 24px 20px; }
      .add { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
      .add [name="title"], .add label, .add button { grid-column: 1 / -1; }
      .add label input { flex: 1; }
      .view, .view form { display: grid; gap: 12px; }
      .view label { justify-content: space-between; }
      .view select { width: 65%; max-width: none; }
      li { grid-template-columns: 44px minmax(0, 1fr); padding: 12px 0; }
      li form { grid-row: 1 / 3; }
      .meta { display: flex; flex-wrap: wrap; gap: 0 12px; font-size: 14px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks">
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
  <ul>${sortTasks(shown, sort).map(row).join('')}</ul>` : '<p class="empty">No tasks to show.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
