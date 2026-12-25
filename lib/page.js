const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** Query string that keeps the current search and owner filter across form posts. */
function filterQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const query = params.toString();
  return query ? `?${query}` : '';
}

function row(task, keep, on) {
  const overdue = isOverdue(task, on);
  const label = escape(task.title);
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle${keep}"><button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${label}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>` : ''}
      <details class="edit">
        <summary aria-label="Edit ${label}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit${keep}">
          <input name="title" value="${label}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete${keep}"><button class="delete" aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function renderPage(tasks, { q = '', owner = '', deleted = null, on = today() } = {}) {
  const counts = summary(tasks);
  const keep = filterQuery({ q, owner });
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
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
    .overdue { border-left-color: #c00; background: #fdecec; }
    .overdue .due { color: #c00; font-weight: 600; }
    .edit summary { cursor: pointer; color: #06c; }
    .edit[open] { flex-basis: 100%; order: 10; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .undo { display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: #fff7d6; border: 1px solid #e6d27a; margin: 12px 0; }
    .undo form { margin: 0; }
    .filters { margin: 16px 0; display: flex; flex-wrap: wrap; gap: 8px; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo}
  <form method="post" action="/tasks${keep}">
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
    ${keep ? '<a href="/">Clear</a>' : ''}
  </form>
  ${shown.length ? `<ul>${shown.map((task) => row(task, keep, on)).join('')}</ul>` : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
