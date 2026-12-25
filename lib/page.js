const { PRIORITY_LABELS, today, sortTasks, isOverdue, filterTasks, owners, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, back, now) {
  const overdue = isOverdue(task, now);
  const hidden = `<input type="hidden" name="back" value="${escape(back)}">`;
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle">${hidden}<button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">Due ${escape(task.due)}</span>` : ''}
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <details class="edit">
        <summary>Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">${hidden}
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete">${hidden}<button aria-label="Delete ${escape(task.title)}">Delete</button></form>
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
 * @param {object} view  query/owner filter the list, deleted is a just-deleted task to offer undo for,
 *                       now is today's date (YYYY-MM-DD).
 */
function renderPage(tasks, { query = '', owner = '', deleted = null, now = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, { query, owner }));
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (owner) params.set('owner', owner);
  const back = params.toString() ? `?${params}` : '';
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
    li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; padding: 6px 8px; border-radius: 4px; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #555; }
    .overdue { background: #fdecea; }
    .overdue .due { color: #b00020; font-weight: 600; }
    .badge { background: #b00020; color: #fff; padding: 0 6px; border-radius: 3px; font-size: 0.85em; }
    .edit summary { cursor: pointer; color: #0057b8; }
    .edit[open] { order: 1; flex-basis: 100%; }
    .edit[open] form { display: inline-flex; flex-wrap: wrap; gap: 6px; margin-left: 6px; }
    .undo { background: #fff8d6; padding: 8px 12px; border-radius: 4px; display: inline-block; margin-bottom: 12px; }
    .filters { margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(deleted, back)}
  <form method="post" action="/tasks">
    <input type="hidden" name="back" value="${escape(back)}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(query)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${back ? '<a href="/">Clear</a>' : ''}
  </form>
  <ul>${shown.map((task) => row(task, back, now)).join('')}</ul>
  ${shown.length ? '' : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
