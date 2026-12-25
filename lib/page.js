const { PRIORITY_LABELS, sortTasks, summary, isOverdue, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDue = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function dueCell(task, day) {
  if (!task.due) return '<span class="due"></span>';
  if (isOverdue(task, day)) return `<span class="due overdue-label">Overdue · ${formatDue(task.due)}</span>`;
  return `<span class="due">Due ${formatDue(task.due)}</span>`;
}

function row(task, day) {
  const classes = [task.done && 'done', isOverdue(task, day) && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueCell(task, day)}
    </li>`;
}

function renderPage(tasks, day = today()) {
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
    .due { color: #666; }
    .overdue { background: #fdecea; border-left: 4px solid #c62828; padding-left: 8px; }
    .overdue-label { color: #c62828; font-weight: 600; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map((task) => row(task, day)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
