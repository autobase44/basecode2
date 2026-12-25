const { PRIORITY_LABELS, sortTasks, summary, dateKey, isOverdue } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 2026-12-20 reads as "20 Dec 2026". */
function formatDue(due) {
  const [year, month, day] = due.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function row(task, today) {
  const overdue = isOverdue(task, today);
  const due = task.due
    ? `<span class="due${overdue ? ' overdue' : ''}">${overdue ? 'Overdue · ' : 'Due '}${formatDue(task.due)}</span>`
    : '';
  return `<li class="${[task.done ? 'done' : '', overdue ? 'overdue' : ''].filter(Boolean).join(' ')}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      ${due}
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks, today = dateKey()) {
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
    .due { color: #555; font-size: 0.9em; }
    li.overdue { background: #fdecec; border-left: 3px solid #c62828; padding-left: 8px; }
    .due.overdue { color: #c62828; font-weight: 600; }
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
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map((task) => row(task, today)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
