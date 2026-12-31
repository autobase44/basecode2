const { PRIORITY_LABELS, sortTasks, summary, isOverdue } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDue(dueDate) {
  const [year, month, day] = dueDate.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function dueLabel(task, overdue) {
  if (!task.dueDate) return '';
  return `<span class="due${overdue ? ' overdue' : ''}">${overdue ? 'Overdue ·' : 'Due'} ${formatDue(task.dueDate)}</span>`;
}

function row(task) {
  const overdue = isOverdue(task);
  const classes = [task.done ? 'done' : '', overdue ? 'overdue-row' : ''].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      ${dueLabel(task, overdue)}
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks) {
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
    .due { color: #555; font-size: .9em; }
    .due.overdue { color: #b00020; font-weight: 600; }
    li.overdue-row { background: #fdecee; }
    .p5 { color: red; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <input type="date" name="dueDate" aria-label="Due date">
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
