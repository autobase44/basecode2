const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current filters as a query string, so forms can return to the same view. */
function filterQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const query = params.toString();
  return query ? `?${query}` : '';
}

function row(task, back, on) {
  const overdue = isOverdue(task, on);
  const label = escape(task.title);
  const backField = `<input type="hidden" name="back" value="${escape(back)}">`;
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-task-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle">${backField}<button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form class="edit" method="post" action="/tasks/${task.id}/edit">${backField}
        <input class="title" name="title" value="${label}" aria-label="Title of ${label}" required>
        <input class="owner" name="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner of ${label}">
        <select class="priority p${task.priority}" name="priority" aria-label="Priority of ${label}">${priorityOptions(task.priority)}</select>
        <input class="due" type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${label}">
        <button aria-label="Save ${label}">Save</button>
      </form>
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <form method="post" action="/tasks/${task.id}/delete">${backField}<button aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<form class="undo" method="post" action="/tasks/${task.id}/restore" data-testid="undo">
    <input type="hidden" name="back" value="${escape(back)}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

function renderPage(tasks, { q = '', owner = '', deleted = null, on = today() } = {}) {
  const counts = summary(tasks);
  const back = filterQuery({ q, owner });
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
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-radius: 6px; }
    li form { margin: 0; }
    .edit { display: flex; flex-wrap: wrap; gap: 6px; }
    .edit input, .edit select { border: 1px solid transparent; background: transparent; font: inherit; padding: 2px 4px; }
    .edit input:hover, .edit input:focus, .edit select:hover, .edit select:focus { border-color: #bbb; background: #fff; }
    .edit .title { min-width: 14em; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; }
    .badge { background: #c62828; color: #fff; font-size: 0.8em; font-weight: 600; padding: 2px 8px; border-radius: 10px; }
    .undo { background: #fff8e1; padding: 8px 12px; border-radius: 6px; margin: 12px 0; }
    .filters { margin: 16px 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input type="hidden" name="back" value="${escape(back)}">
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
    ${back ? '<a href="/">Clear</a>' : ''}
  </form>
  ${undoBanner(deleted, back)}
  ${back ? `<p data-testid="shown">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${shown.map((task) => row(task, back, on)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage, filterQuery };
