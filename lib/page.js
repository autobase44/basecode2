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
  <script>
    (function () {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (error) {}
      var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    })();
  </script>
  <style>
    :root { color-scheme: light; --bg: #ffffff; --ink: #222222; --line: #d6d6d6; --urgent: #c62828; }
    :root[data-theme="dark"] { color-scheme: dark; --bg: #16181c; --ink: #e8eaed; --line: #3a3f46; --urgent: #ff8a80; }
    body { font-family: system-ui, sans-serif; margin: 40px; background: var(--bg); color: var(--ink); }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: var(--urgent); }
    .theme-toggle { font: inherit; color: inherit; background: transparent; border: 1px solid var(--line); border-radius: 6px; padding: 6px 12px; cursor: pointer; }
  </style>
</head>
<body>
  <header>
    <h1>Team tasks</h1>
    <button type="button" class="theme-toggle" data-testid="theme-toggle" aria-pressed="false">Dark mode</button>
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
      var button = document.querySelector('.theme-toggle');
      var sync = function () {
        var dark = root.dataset.theme === 'dark';
        button.setAttribute('aria-pressed', String(dark));
        button.textContent = dark ? 'Light mode' : 'Dark mode';
      };
      button.addEventListener('click', function () {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('theme', root.dataset.theme); } catch (error) {}
        sync();
      });
      sync();
    })();
  </script>
</body>
</html>`;
}

module.exports = { renderPage };
