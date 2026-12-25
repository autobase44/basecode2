const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current search and owner filter as a query string, kept across every action. */
function filterQuery({ q = '', owner = '' }, extra = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  Object.entries(extra).forEach(([key, value]) => params.set(key, value));
  const text = params.toString();
  return text ? `?${text}` : '';
}

function editRow(task, query) {
  return `<li class="editing" data-id="${task.id}">
      <form class="edit" method="post" action="/tasks/${task.id}/edit${query}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" required>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
        <button>Save</button>
        <a href="/${query}">Cancel</a>
      </form>
    </li>`;
}

function row(task, query, on) {
  const overdue = isOverdue(task, on);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const editLink = `/${filterQuery(Object.fromEntries(new URLSearchParams(query)), { edit: task.id })}`;
  return `<li class="${classes}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle${query}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">Due ${escape(task.due)}</span>` : ''}
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <a class="action" href="${escape(editLink)}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="/tasks/${task.id}/delete${query}"><button class="action" aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

/**
 * The task list page.
 * view: { q, owner } filter, `edit` id of the row being edited, `undo` the task just deleted, `error` message, `on` today's date.
 */
function renderPage(tasks, view = {}) {
  const { q = '', owner = '', edit, undo, error, on = today() } = view;
  const counts = summary(tasks);
  const query = filterQuery({ q, owner });
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const filtering = Boolean(q || owner);
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const rows = shown.map((task) => (Number(edit) === task.id ? editRow(task, query) : row(task, query, on))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 3px solid transparent; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 0.9em; }
    .overdue { border-left-color: #c00; background: #fff1f1; }
    .overdue .due { color: #c00; font-weight: 600; }
    .badge { background: #c00; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; font-weight: 600; }
    .action { font-size: 0.85em; color: #555; }
    .edit { display: flex; flex-wrap: wrap; gap: 8px; }
    .filters { display: flex; gap: 8px; margin: 16px 0 0; }
    .notice { background: #f3f6ff; border: 1px solid #c8d4f5; padding: 8px 12px; display: flex; gap: 12px; align-items: center; }
    .notice form { margin: 0; }
    .error { color: #c00; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${undo ? `<div class="notice" role="status">Deleted “${escape(undo.title)}”.
    <form method="post" action="/tasks/${undo.id}/restore${query}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="/tasks${query}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtering ? '<a href="/">Clear</a>' : ''}
  </form>
  ${filtering ? `<p data-testid="showing">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${rows}</ul>
  ${filtering && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage, filterQuery };
