const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task) {
  return `<li class="${task.done ? 'done' : ''}" data-title="${escape(String(task.title).toLowerCase())}" data-owner="${escape(String(task.owner || '').toLowerCase())}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks) {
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
    li { display: flex; gap: 12px; padding: 6px 0; }
    li[hidden] { display: none; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .search-row { display: flex; align-items: center; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
    #task-count { color: #666; }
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
  <div class="search-row">
    <input type="search" id="task-search" placeholder="Search title or owner" aria-label="Search tasks">
    <button type="button" id="task-clear" hidden>Clear</button>
    <span id="task-count" hidden></span>
  </div>
  <ul id="tasks">${sortTasks(tasks).map(row).join('')}</ul>
  <p class="empty" hidden>No tasks match your search.</p>
  <script>
    (function () {
      const box = document.getElementById('task-search');
      const clear = document.getElementById('task-clear');
      const count = document.getElementById('task-count');
      const items = Array.from(document.querySelectorAll('#tasks li'));
      const empty = document.querySelector('.empty');
      function apply() {
        const needle = box.value.trim().toLowerCase();
        let shown = 0;
        items.forEach(function (item) {
          const hit = !needle || item.dataset.title.indexOf(needle) !== -1 || item.dataset.owner.indexOf(needle) !== -1;
          item.hidden = !hit;
          if (hit) shown += 1;
        });
        empty.hidden = shown > 0;
        clear.hidden = !needle;
        count.hidden = !needle;
        count.textContent = shown + ' of ' + items.length + ' tasks match';
      }
      box.addEventListener('input', apply);
      clear.addEventListener('click', function () {
        box.value = '';
        apply();
        box.focus();
      });
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderPage };
