const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task) {
  return `<li class="${task.done ? 'done' : ''}" data-search="${escape(`${task.title} ${task.owner}`.toLowerCase())}">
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
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <p role="search">
    <input type="search" data-testid="search" placeholder="Search by title or owner" aria-label="Search tasks">
    <button type="button" data-testid="clear-search" hidden>Clear</button>
  </p>
  <p data-testid="matches" hidden></p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map(row).join('')}</ul>
  <p data-testid="empty" hidden>No tasks match your search.</p>
  <script>
    const searchBox = document.querySelector('[data-testid="search"]');
    const clearButton = document.querySelector('[data-testid="clear-search"]');
    const matches = document.querySelector('[data-testid="matches"]');
    const empty = document.querySelector('[data-testid="empty"]');
    const tasks = Array.from(document.querySelectorAll('ul li'));
    const apply = () => {
      const needle = searchBox.value.trim().toLowerCase();
      let shown = 0;
      tasks.forEach((task) => {
        task.hidden = Boolean(needle) && !task.dataset.search.includes(needle);
        if (!task.hidden) shown += 1;
      });
      clearButton.hidden = !searchBox.value;
      matches.hidden = !needle;
      matches.textContent = shown + ' of ' + tasks.length + ' tasks match';
      empty.hidden = shown > 0;
    };
    searchBox.addEventListener('input', apply);
    clearButton.addEventListener('click', () => {
      searchBox.value = '';
      searchBox.focus();
      apply();
    });
  </script>
</body>
</html>`;
}

module.exports = { renderPage };
