const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, todayISO } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, { today, keep }) {
  const overdue = isOverdue(task, today);
  const action = (verb) => `/tasks/${task.id}/${verb}${keep}`;
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}" data-task-id="${task.id}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>` : ''}
      <details class="edit">
        <summary>Edit</summary>
        <form method="post" action="${action('edit')}">
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="${action('delete')}"><button class="delete" aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

/**
 * The task list page. `view` carries the search text `q`, the `owner` filter,
 * a just-deleted task to offer undo for, and `today` (for overdue).
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, today = todayISO() } = {}) {
  const counts = summary(tasks);
  const params = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
  const keep = params ? `?${params}` : '';
  const owners = [...new Set(tasks.map((task) => task.owner).filter(Boolean))].sort();
  const ownerOptions = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const undo = deleted ? `<div class="undo" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="/tasks/${deleted.id}/restore${keep}"><button>Undo</button></form></div>` : '';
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
    details.edit summary { cursor: pointer; color: #1a5fb4; }
    details.edit[open] { flex-basis: 100%; order: 1; }
    details.edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .undo { display: flex; gap: 8px; align-items: center; background: #fff8e1; padding: 8px 12px; margin: 12px 0; }
    .undo form { margin: 0; }
    .filters { margin: 16px 0; display: flex; gap: 8px; flex-wrap: wrap; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks${keep}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${undo}
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${keep ? '<a href="/">Clear</a>' : ''}
  </form>
  <ul>${shown.map((task) => row(task, { today, keep })).join('')}</ul>
  ${shown.length ? '' : `<p class="empty">${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage };
