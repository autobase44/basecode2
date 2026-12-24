const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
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
    li form { margin: 0; }
    li[hidden] { display: none; }
    .search { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 12px 0; }
    .search input { padding: 4px 6px; min-width: 220px; }
    .match-count { color: #555; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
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
  <form class="search" role="search">
    <input type="search" name="q" placeholder="Search tasks" aria-label="Search tasks by title or owner" autocomplete="off" data-testid="search">
    <button type="button" data-testid="clear-search" hidden>Clear</button>
    <span class="match-count" data-testid="match-count" aria-live="polite"></span>
  </form>
  <ul>${sortTasks(tasks).map(row).join('')}</ul>
  <p data-testid="no-matches" hidden>No tasks match your search.</p>
  <script>
    (() => {
      const input = document.querySelector('[data-testid="search"]');
      const rows = Array.from(document.querySelectorAll('ul li'));
      const empty = document.querySelector('[data-testid="no-matches"]');
      const count = document.querySelector('[data-testid="match-count"]');
      const clear = document.querySelector('[data-testid="clear-search"]');
      const apply = () => {
        const query = input.value.trim();
        const terms = query.toLowerCase().split(/\\s+/).filter(Boolean);
        let shown = 0;
        rows.forEach((row) => {
          const text = \`\${row.querySelector('.title').textContent} \${row.querySelector('.owner').textContent}\`.toLowerCase();
          const match = terms.every((term) => text.includes(term));
          row.hidden = !match;
          if (match) shown += 1;
        });
        empty.hidden = shown > 0;
        clear.hidden = !query;
        count.textContent = query && shown ? \`\${shown} \${shown === 1 ? 'task matches' : 'tasks match'}\` : '';
      };
      input.form.addEventListener('submit', (event) => event.preventDefault());
      input.addEventListener('input', apply);
      clear.addEventListener('click', () => { input.value = ''; apply(); input.focus(); });
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderPage };
