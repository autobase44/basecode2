const { sortTasks } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The archived tasks page: finished tasks, with a button to put one back on the list. */
function renderArchive(tasks) {
  const done = sortTasks(tasks).filter((task) => task.done);
  const rows = done.map((task) => `<li>
      <span class="title">${escape(task.title)}</span>
      <form method="post" action="/archive/${task.id}/restore"><button aria-label="Restore ${escape(task.title)}">Restore</button></form>
    </li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Archived tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
  </style>
</head>
<body>
  <h1>Archived tasks</h1>
  <p><a href="/">Back to the task list</a></p>
  ${done.length ? `<ul data-testid="archive">${rows}</ul>` : '<p data-testid="archive-empty">Nothing archived yet.</p>'}
</body>
</html>`;
}

module.exports = { renderArchive };
