const { PRIORITY_LABELS, SORTS, sortTasks, summary } = require('./tasks');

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

function renderPage(tasks, sort = 'priority') {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sortOptions = Object.entries(SORTS)
    .map(([value, { label }]) => `<option value="${value}"${value === sort ? ' selected' : ''}>${label}</option>`).join('');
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
    .sort { margin-top: 20px; }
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
  <form class="sort" method="post" action="/sort">
    <label>Sort by <select name="sort" autocomplete="off" onchange="this.form.submit()">${sortOptions}</select></label>
    <noscript><button>Sort</button></noscript>
  </form>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
