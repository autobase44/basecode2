const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The workload page: how many open and how many finished tasks each person has. */
function renderWorkload(tasks) {
  const people = new Map();
  for (const task of tasks) {
    const counts = people.get(task.owner) || { open: 0, done: 0 };
    if (task.done) counts.done += 1;
    else counts.open += 1;
    people.set(task.owner, counts);
  }
  const rows = [...people]
    .map(([owner, counts]) => `<tr><td>${escape(owner)}</td><td>${counts.open}</td><td>${counts.done}</td></tr>`)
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
