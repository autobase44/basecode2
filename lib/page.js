const { PRIORITY_LABELS, sortTasks, summary, today, isOverdue } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2026-03-09 reads as "9 Mar 2026". */
function formatDue(due) {
  const [year, month, day] = due.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function dueCell(task, date) {
  if (!task.due) return '<span class="due"></span>';
  const overdue = isOverdue(task, date);
  return `<span class="due${overdue ? ' overdue' : ''}">${overdue ? 'Overdue · ' : ''}${formatDue(task.due)}</span>`;
}

function row(task, date) {
  return `<li class="${task.done ? 'done' : ''}${isOverdue(task, date) ? ' is-overdue' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      ${dueCell(task, date)}
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks) {
  const date = today();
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
    li { display: flex; gap: 12px; padding: 6px 0; align-items: baseline; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .title { flex: 1; }
    .due { min-width: 8.5em; color: #666; font-variant-numeric: tabular-nums; }
    .is-overdue { border-left: 3px solid #c62828; padding-left: 8px; background: #fdf1f1; }
    .is-overdue .due { color: #c62828; font-weight: 600; }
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
  <ul>${sortTasks(tasks).map((task) => row(task, date)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
