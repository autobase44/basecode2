const { ownerLabel } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The finished tasks, the newest first. */
function renderDone(tasks) {
  const items = tasks.filter((task) => task.done).reverse()
    .map((task) => `<li>${escape(task.title)}, ${escape(ownerLabel(task.owner))}</li>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Finished tasks</title></head>
<body><h1>Finished tasks</h1><ul>${items}</ul><p><a href="/">Back</a></p></body></html>`;
}

module.exports = { renderDone };
