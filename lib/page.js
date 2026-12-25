const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const todayISO = () => new Date().toISOString().slice(0, 10);

function formatDue(due, today) {
  const [year, month, day] = due.split('-').map(Number);
  const label = `${MONTHS[month - 1]} ${day}`;
  return year === Number(today.slice(0, 4)) ? label : `${label} ${year}`;
}

function row(task, today) {
  const overdue = Boolean(task.due) && !task.done && task.due < today;
  const classes = [task.done ? 'done' : '', overdue ? 'overdue' : ''].filter(Boolean).join(' ');
  const due = task.due
    ? `<span class="due${overdue ? ' overdue' : ''}" data-due="${escape(task.due)}">${overdue ? 'Overdue' : 'Due'} ${formatDue(task.due, today)}</span>`
    : '';
  return `<li${classes ? ` class="${classes}"` : ''}>
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
    </li>`;
}

function renderPage(tasks) {
  const today = todayISO();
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
    li { align-items: baseline; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 13px; margin-left: auto; }
    .due.overdue { color: #b00020; font-weight: 600; }
    li.overdue { background: #fdecec; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <input name="due" type="date" aria-label="Due date">
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map((task) => row(task, today)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
