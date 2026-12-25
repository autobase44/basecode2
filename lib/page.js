const { PRIORITY_LABELS, sortTasks, summary, filterTasks, owners, isOverdue, todayISO } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The query string of the current view, so every action returns to the same search and filter. */
function viewQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const text = params.toString();
  return text ? `?${text}` : '';
}

function dueLabel(task, today) {
  if (!task.due) return '';
  const overdue = isOverdue(task, today);
  return `<span class="due${overdue ? ' overdue' : ''}">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>`;
}

function row(task, back, today) {
  const label = escape(task.title);
  return `<li data-id="${task.id}" class="${task.done ? 'done' : ''}${isOverdue(task, today) ? ' overdue' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle">${back}<button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${label}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task, today)}
      <details class="edit">
        <summary aria-label="Edit ${label}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">${back}
          <input name="title" value="${label}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete">${back}<button class="delete" aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function undoBanner(deleted, back) {
  if (!deleted) return '';
  return `<div class="banner" role="status" data-testid="undo">
    Deleted “${escape(deleted.title)}”.
    <form method="post" action="/tasks/${deleted.id}/restore">${back}<button>Undo</button></form>
  </div>`;
}

function filterForm(allTasks, { q = '', owner = '' }) {
  const ownerOptions = owners(allTasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * view: { q, owner } search and owner filter, deleted: the task just deleted (for the undo banner),
 * today: YYYY-MM-DD used to decide what is overdue.
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, today = todayISO() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const back = `<input type="hidden" name="back" value="${escape(viewQuery({ q, owner }))}">`;
  const filtered = q || owner;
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
    li.overdue { border-left-color: #c62828; background: #fdecea; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #555; font-size: 0.9em; }
    .due.overdue { color: #b71c1c; font-weight: 600; }
    .edit summary { cursor: pointer; color: #1565c0; }
    .edit[open] form { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .delete { color: #b71c1c; }
    .filters { display: flex; gap: 8px; align-items: center; margin: 16px 0; }
    .banner { display: flex; gap: 8px; align-items: center; background: #fff8e1; border: 1px solid #ffe082; padding: 8px 12px; margin: 12px 0; }
    .banner form { margin: 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(deleted, back)}
  <form method="post" action="/tasks">${back}
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, { q, owner })}
  ${filtered ? `<p data-testid="shown">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${shown.map((task) => row(task, back, today)).join('')}</ul>
  ${filtered && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage, viewQuery };
