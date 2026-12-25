const { PRIORITY_LABELS, sortTasks, filterTasks, owners, summary, isOverdue, todayISO } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, today) {
  const overdue = isOverdue(task, today);
  const form = `edit-${task.id}`;
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}" data-task-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <form id="${form}" method="post" action="/tasks/${task.id}/edit"></form>
      <input form="${form}" name="title" class="title" value="${escape(task.title)}" aria-label="Title" required>
      <input form="${form}" name="owner" class="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
      <select form="${form}" name="priority" class="priority p${task.priority}" aria-label="Priority">${priorityOptions(task.priority)}</select>
      <input form="${form}" type="date" name="due" class="due" value="${escape(task.due)}" aria-label="Due date">
      <span class="flag">${overdue ? '<span class="badge">Overdue</span>' : ''}</span>
      <button form="${form}">Save</button>
      <form method="post" action="/tasks/${task.id}/delete"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function undoBanner(task) {
  if (!task) return '';
  return `<form class="undo" method="post" action="/tasks/${task.id}/restore" role="status">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/**
 * @param {object[]} tasks all tasks
 * @param {{q?: string, owner?: string, today?: string, undo?: object|null}} view
 */
function renderPage(tasks, { q = '', owner = '', today = todayISO(), undo = null } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    li input, li select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    li input:hover, li input:focus, li select:hover, li select:focus { border-color: #bbb; background: #fff; }
    li .title { flex: 1 1 200px; }
    li .owner { width: 120px; }
    li .priority { width: 110px; }
    li .due { width: 150px; }
    li .flag { width: 64px; }
    .done .title { text-decoration: line-through; color: #777; }
    .p5 { color: red; }
    .overdue { border-left-color: #c62828; background: #fdecea; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .badge { background: #c62828; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; }
    .undo { background: #fff8e1; padding: 8px 12px; margin: 12px 0; }
    .filters { margin: 16px 0; display: flex; gap: 8px; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(undo)}
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>
  <ul>${shown.map((task) => row(task, today)).join('')}</ul>
  ${shown.length ? '' : '<p data-testid="empty">No tasks match.</p>'}
  <script>document.querySelector('.filters select').addEventListener('change', (e) => e.target.form.submit());</script>
</body>
</html>`;
}

module.exports = { renderPage };
