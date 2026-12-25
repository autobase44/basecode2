const { PRIORITY_LABELS, sortTasks, filterTasks, owners, summary, isOverdue, todayISO } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, { today, back }) {
  const overdue = isOverdue(task, today);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const title = escape(task.title);
  return `<li class="${classes}" data-task-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle${back}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${task.due}</span>` : ''}
      <details class="edit">
        <summary aria-label="Edit ${title}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit${back}">
          <input name="title" value="${title}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${task.due}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete${back}"><button class="delete" aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<div class="undo" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore${back}"><button>Undo</button></form></div>`;
}

/**
 * @param view.q        search text for titles
 * @param view.owner    show only this owner's tasks
 * @param view.deleted  a just-deleted task to offer undo for
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, today = todayISO() } = {}) {
  const counts = summary(tasks);
  const params = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
  const back = params ? `?${params}` : '';
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const ownerOptions = ['<option value="">All owners</option>', ...owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`)].join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; padding: 6px 8px; border-radius: 6px; }
    li form, .undo form { margin: 0; display: inline; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 0.9em; }
    .overdue { background: #fdecea; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .edit summary { cursor: pointer; color: #555; }
    .edit[open] { flex-basis: 100%; }
    .undo { background: #fff8e1; padding: 8px 12px; border-radius: 6px; }
    .filters { margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(deleted, back)}
  <form method="post" action="/tasks${back}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner">${ownerOptions}</select>
    <button>Filter</button>
    ${back ? '<a href="/">Clear</a>' : ''}
  </form>
  <ul>${shown.map((task) => row(task, { today, back })).join('')}</ul>
  ${shown.length ? '' : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
