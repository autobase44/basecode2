const { PRIORITY_LABELS, sortTasks, filterTasks, owners, summary, isOverdue, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, back, on) {
  const overdue = isOverdue(task, on);
  const label = escape(task.title);
  const returnTo = `<input type="hidden" name="back" value="${escape(back)}">`;
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle">${returnTo}<button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form method="post" action="/tasks/${task.id}/edit" class="edit">${returnTo}
        <input name="title" value="${label}" aria-label="Title of ${label}" class="title" required>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner of ${label}" placeholder="Owner" class="owner">
        <select name="priority" aria-label="Priority of ${label}" class="priority p${task.priority}">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${label}" class="due">
        ${overdue ? '<span class="badge">Overdue</span>' : ''}
        <button aria-label="Save ${label}">Save</button>
      </form>
      <form method="post" action="/tasks/${task.id}/delete">${returnTo}<button aria-label="Delete ${label}" class="delete">Delete</button></form>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<div class="banner" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore"><input type="hidden" name="back" value="${escape(back)}"><button>Undo</button></form>
  </div>`;
}

/**
 * @param tasks every task in the store
 * @param view  { q, owner } filters, `deleted` (a just-deleted task to offer undo for), `on` (today's date)
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, on = today() } = {}) {
  const counts = summary(tasks, on);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const params = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value));
  const back = params.toString() ? `/?${params}` : '/';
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
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    li input, li select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    li input:hover, li input:focus, li select:hover, li select:focus { border-color: #bbb; background: #fff; }
    li .title { min-width: 14em; }
    li .owner { width: 7em; }
    .done .title { text-decoration: line-through; color: #888; }
    .p5 { color: red; }
    .overdue { border-left-color: #c00; background: #fff0f0; }
    .overdue .due { color: #c00; font-weight: 600; }
    .badge { background: #c00; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; }
    .delete { color: #a00; }
    .banner { display: flex; gap: 8px; align-items: center; background: #fffbe6; border: 1px solid #e6d27a; padding: 8px 12px; margin: 12px 0; }
    .banner form { margin: 0; }
    .filters { margin: 16px 0 0; display: flex; gap: 8px; align-items: center; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(deleted, back)}
  <form method="post" action="/tasks">
    <input type="hidden" name="back" value="${escape(back)}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtering ? `<a href="/">Clear</a> <span data-testid="shown">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  <ul>${shown.map((task) => row(task, back, on)).join('')}</ul>
  ${filtering && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage };
