const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current search as a query string, so actions bring people back to the same view. */
function viewQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const text = params.toString();
  return text ? `?${text}` : '';
}

function row(task, day, query) {
  const overdue = isOverdue(task, day);
  const label = escape(task.title);
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle${query}"><button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form method="post" action="/tasks/${task.id}/edit${query}" class="edit">
        <input class="title" name="title" value="${label}" aria-label="Title of ${label}" required>
        <input class="owner" name="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner of ${label}">
        <select class="priority p${task.priority}" name="priority" aria-label="Priority of ${label}">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${label}">
        ${overdue ? '<span class="badge">Overdue</span>' : ''}
        <button aria-label="Save ${label}">Save</button>
      </form>
      <form method="post" action="/tasks/${task.id}/delete${query}"><button aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function undoBanner(task, query) {
  if (!task) return '';
  return `<form method="post" action="/tasks/${task.id}/restore${query}" class="undo" role="status">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

function filterForm(tasks, { q = '', owner = '' }) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * The task page. `view` holds the search (`q`, `owner`), a task just deleted
 * (`deleted`, for the undo banner) and `today` (YYYY-MM-DD) for overdue checks.
 */
function renderPage(tasks, view = {}) {
  const counts = summary(tasks);
  const day = view.today || today();
  const query = viewQuery(view);
  const shown = sortTasks(filterTasks(tasks, view));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 0 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .edit input, .edit select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    .edit input:hover, .edit input:focus, .edit select:hover, .edit select:focus { border-color: #bbb; background: #fff; }
    .edit .title { min-width: 14em; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #c62828; }
    .badge { background: #c62828; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.85em; }
    .undo { background: #fff8e1; border: 1px solid #f0c36d; padding: 8px 12px; margin: 12px 0; }
    .filters { margin: 16px 0 0; display: flex; gap: 8px; align-items: center; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(view.deleted, query)}
  <form method="post" action="/tasks${query}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  <ul>${shown.map((task) => row(task, day, query)).join('')}</ul>
  ${shown.length ? '' : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
