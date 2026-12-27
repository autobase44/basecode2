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
    :root {
      color-scheme: light;
      --bg: #ffffff;
      --ink: #222222;
      --line: #c9ccd2;
      --panel: #ffffff;
      --urgent: #cc0000;
    }
    :root[data-theme="dark"] {
      color-scheme: dark;
      --bg: #14161a;
      --ink: #e6e8ec;
      --line: #3a4048;
      --panel: #1e2127;
      --urgent: #ff8a80;
    }
    body { font-family: system-ui, sans-serif; margin: 40px; color: var(--ink); background: var(--bg); }
    header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; align-items: center; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: var(--urgent); }
    input, select, button {
      font: inherit;
      color: var(--ink);
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 4px;
      padding: 4px 8px;
    }
    #theme-toggle { cursor: pointer; }
  </style>
  <script>
    (function () {
      var saved = localStorage.getItem('theme');
      var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    })();
  </script>
</head>
<body>
  <header>
    <h1>Team tasks</h1>
    <button type="button" id="theme-toggle" aria-pressed="false">Dark mode</button>
  </header>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <button>Add</button>
  </form>
  <ul>${sortTasks(tasks).map(row).join('')}</ul>
  <script>
    (function () {
      var root = document.documentElement;
      var button = document.getElementById('theme-toggle');
      function label() {
        var dark = root.dataset.theme === 'dark';
        button.textContent = dark ? 'Light mode' : 'Dark mode';
        button.setAttribute('aria-pressed', String(dark));
      }
      button.addEventListener('click', function () {
        var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = next;
        localStorage.setItem('theme', next);
        label();
      });
      label();
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderPage };
