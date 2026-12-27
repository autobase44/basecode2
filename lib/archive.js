const { sortTasks } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The archived tasks page: finished tasks, with a button to put one back on the list. */
function renderArchive(tasks) {
  const done = sortTasks(tasks).filter((task) => task.done);
  const rows = done.map((task) => `<li>
      <span class="title">${escape(task.title)}</span>
      <form method="post" action="/archive/${task.id}/restore"><button>Bring back</button></form>
    </li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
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
  <p><a href="/">Back to tasks</a></p>
  <ul>${rows}</ul>
</body>
</html>`;
}

module.exports = { renderArchive };
