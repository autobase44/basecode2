const { sortTasks } = require('./tasks');
const { STYLES } = require('./style');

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
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Archived tasks</title>
  <style>${STYLES}</style>
</head>
<body>
  <h1>Archived tasks</h1>
  <p><a href="/">All tasks</a></p>
  <ul>${rows}</ul>
</body>
</html>`;
}

module.exports = { renderArchive };
