const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The workload page: how many open tasks each person has. */
function renderWorkload(tasks) {
  const open = new Map();
  for (const task of tasks) open.set(task.owner, (open.get(task.owner) || 0) + (task.done ? 0 : 1));
  const rows = [...open].map(([owner, count]) => `<tr><td>${escape(owner)}</td><td>${count}</td></tr>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Workload</title>
</head>
<body>
  <h1>Workload</h1>
  <table><tr><th>Person</th><th>Open tasks</th></tr>${rows}</table>
</body>
</html>`;
}

module.exports = { renderWorkload };
