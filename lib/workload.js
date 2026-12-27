const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The workload page: how many open and finished tasks each person has. */
function renderWorkload(tasks) {
  const counts = new Map();
  for (const task of tasks) {
    const entry = counts.get(task.owner) || { open: 0, done: 0 };
    if (task.done) entry.done += 1;
    else entry.open += 1;
    counts.set(task.owner, entry);
  }
  const rows = [...counts].map(([owner, { open, done }]) => `<tr><td>${escape(owner)}</td><td>${open}</td><td>${done}</td></tr>`).join('');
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
