const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current search and owner filter as a query string, so actions can return to the same view. */
function filterQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const query = params.toString();
  return query ? `?${query}` : '';
}

function row(task, back, now) {
  const name = escape(task.title);
  const overdue = isOverdue(task, now);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}" data-task-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle"><input type="hidden" name="back" value="${escape(back)}"><button aria-label="Toggle ${name}">${task.done ? '✓' : '○'}</button></form>
      <form class="edit" method="post" action="/tasks/${task.id}/edit">
        <input type="hidden" name="back" value="${escape(back)}">
        <input class="title" name="title" value="${name}" aria-label="Title of ${name}" required>
        <input class="owner" name="owner" value="${escape(task.owner)}" placeholder="No owner" aria-label="Owner of ${name}">
        <select class="priority p${task.priority}" name="priority" aria-label="Priority of ${name}">${priorityOptions(task.priority)}</select>
        <input class="due" type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${name}">
        ${overdue ? '<span class="badge">Overdue</span>' : ''}
        <button class="save">Save</button>
      </form>
      <form method="post" action="/tasks/${task.id}/delete"><input type="hidden" name="back" value="${escape(back)}"><button class="delete" aria-label="Delete ${name}">Delete</button></form>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<form class="undo" method="post" action="/tasks/${task.id}/restore" role="status">
    <input type="hidden" name="back" value="${escape(back)}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/**
 * @param tasks every task in the store
 * @param options.filters `{ q, owner }` from the query string
 * @param options.deleted a just-deleted task to offer an undo for
 */
function renderPage(tasks, { filters = {}, deleted = null, now = today() } = {}) {
  const q = String(filters.q || '');
  const owner = String(filters.owner || '');
  const back = filterQuery({ q, owner });
  const counts = summary(tasks, now);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const filtered = Boolean(q || owner);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 0 6px 6px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .edit { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .edit input, .edit select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; border-radius: 4px; }
    .edit input:hover, .edit input:focus, .edit select:hover, .edit select:focus { border-color: #bbb; background: #fff; }
    .edit .title { min-width: 14em; }
    .edit .owner { width: 7em; color: #555; }
    .done .title { text-decoration: line-through; color: #888; }
    .p5 { color: red; }
    .overdue { border-left-color: #c00; background: #fff1f1; }
    .overdue .due { color: #c00; font-weight: 600; }
    .badge { background: #c00; color: #fff; font-size: 0.75em; font-weight: 600; padding: 2px 6px; border-radius: 10px; }
    .delete { color: #a00; }
    .undo { background: #fff8d6; border: 1px solid #e6d27a; padding: 8px 12px; border-radius: 6px; margin: 12px 0; }
    .filters { margin: 16px 0 0; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(deleted, back)}
  <form method="post" action="/tasks">
    <input type="hidden" name="back" value="${escape(back)}">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtered ? `<a href="/">Clear</a> <span data-testid="showing">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  <ul>${shown.map((task) => row(task, back, now)).join('')}</ul>
  ${shown.length ? '' : `<p>${filtered ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, filterQuery };
