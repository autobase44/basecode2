const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The workload page: how many open tasks each person has, and how many they have finished. */
function renderWorkload(tasks) {
  const open = new Map();
  const finished = new Map();
  for (const task of tasks) {
    open.set(task.owner, (open.get(task.owner) || 0) + (task.done ? 0 : 1));
    if (task.done) finished.set(task.owner, (finished.get(task.owner) || 0) + 1);
  }
  const rows = [...open]
    .map(([owner, count]) => `<tr><td>${escape(owner)}</td><td>${count}</td><td>${finished.get(owner) || 0}</td></tr>`)
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Workload</title>
</head>
<body>
  <h1>Workload</h1>
  <table><tr><th>Person</th><th>Open tasks</th><th>Finished tasks</th></tr>${rows}</table>
</body>
</html>`;
}

module.exports = { renderWorkload };
