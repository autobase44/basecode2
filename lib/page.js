const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');
const { STYLES } = require('./styles');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task) {
  return `<li class="task${task.done ? ' done' : ''}">
      <form class="toggle" method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}" aria-pressed="${task.done ? 'true' : 'false'}"></button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="meta"><span class="owner">${escape(task.owner)}</span><span class="badge p${task.priority}">${PRIORITY_LABELS[task.priority]}</span></span>
    </li>`;
}

function renderPage(tasks) {
  const counts = summary(tasks);
  const percent = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const list = counts.total
    ? `<ul class="tasks">${sortTasks(tasks).map(row).join('')}</ul>`
    : '<p class="empty">Nothing here yet — add your first task above.</p>';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>${STYLES}</style>
</head>
<body>
  <main class="shell">
    <header class="head">
      <h1>Team tasks</h1>
      <p class="summary" data-testid="summary"><strong>${counts.open}</strong> open · <strong>${counts.done}</strong> of <strong>${counts.total}</strong> done</p>
      <div class="track" role="progressbar" aria-label="Tasks completed" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}"><span style="width:${percent}%"></span></div>
    </header>
    <form class="composer" method="post" action="/tasks">
      <input class="field title-field" name="title" placeholder="What needs doing?" aria-label="New task" required autofocus>
      <input class="field owner-field" name="owner" placeholder="Owner" aria-label="Owner">
      <select class="field priority-field" name="priority" aria-label="Priority">${options}</select>
      <button class="add">Add</button>
    </form>
    ${list}
  </main>
</body>
</html>`;
}

module.exports = { renderPage };
