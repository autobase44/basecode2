const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, on) {
  const overdue = isOverdue(task, on);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const due = task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>` : '';
  return `<li class="${classes}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <details class="edit">
        <summary aria-label="Edit ${escape(task.title)}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete"><button class="delete" aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function undoBanner(task) {
  if (!task) return '';
  return `<div class="banner" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore"><button>Undo</button></form></div>`;
}

/**
 * The task page. `filters` holds the search text `q` and the `owner` to show;
 * `deleted` is a just-deleted task to offer an undo for.
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, on = today() } = {}) {
  const counts = summary(tasks, on);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const filtering = Boolean(q || owner);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 0.9em; }
    .overdue { border-left-color: #c62828; background: #fdecea; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .edit summary { cursor: pointer; color: #1565c0; }
    .edit[open] { flex-basis: 100%; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .delete { color: #c62828; }
    .banner { display: flex; gap: 12px; align-items: center; background: #fff8e1; border: 1px solid #f0c36d; padding: 8px 12px; margin: 12px 0; }
    .banner form { margin: 0; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(deleted)}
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
    ${filtering ? '<a href="/">Clear</a>' : ''}
  </form>
  ${filtering ? `<p data-testid="showing">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${shown.map((task) => row(task, on)).join('')}</ul>
  ${filtering && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage };
