const { PRIORITY_LABELS, sortTasks, summary, daysOpen } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ageLabel = (days) => (days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'}`);

function row(task, now) {
  const age = task.done ? '' : `<span class="age">${ageLabel(daysOpen(task, now))}</span>`;
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta">
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${age}
      </span>
    </li>`;
}

function renderPage(tasks, now = Date.now()) {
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
    li { display: flex; flex-wrap: wrap; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    .title { min-width: 0; overflow-wrap: break-word; }
    .meta { display: flex; flex-wrap: wrap; gap: 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .age { flex: 0 0 auto; white-space: nowrap; font-size: 13px; color: #666; }
    /* Narrow screens (iPhone): the title gets its own line, owner, priority and days sit below it. */
    @media (max-width: 520px) {
      body { margin: 20px 16px; }
      li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; column-gap: 10px; row-gap: 2px; }
      .title { grid-column: 2; }
      /* A long owner name wraps its own text instead of pushing the days onto a line of its own. */
      .meta { grid-column: 2; gap: 10px; flex-wrap: nowrap; min-width: 0; }
      .owner { min-width: 0; overflow-wrap: break-word; }
      .priority { flex: 0 0 auto; }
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
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map((task) => row(task, now)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
