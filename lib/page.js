const { PRIORITY_LABELS, sortTasks, filterTasks, owners, summary, isOverdue, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, ret, now) {
  const overdue = isOverdue(task, now);
  const name = escape(task.title);
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-id="${task.id}">
      <div class="line">
        <form method="post" action="/tasks/${task.id}/toggle">${ret}<button aria-label="Toggle ${name}">${task.done ? '✓' : '○'}</button></form>
        <span class="title">${name}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${task.due ? `<span class="due">Due ${escape(task.due)}</span>` : ''}
        ${overdue ? '<span class="badge">Overdue</span>' : ''}
        <form method="post" action="/tasks/${task.id}/delete" class="delete">${ret}<button aria-label="Delete ${name}">Delete</button></form>
      </div>
      <details class="edit">
        <summary aria-label="Edit ${name}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">${ret}
          <input name="title" value="${name}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input name="due" type="date" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
    </li>`;
}

/**
 * view: { q, owner } filters, `deleted` the task just deleted (for the undo banner), `now` today's date.
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, now = today() } = {}) {
  const counts = summary(tasks, now);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const query = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
  const ret = `<input type="hidden" name="return" value="${escape(query)}">`;
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const filtering = q || owner;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { padding: 6px 8px; border-left: 3px solid transparent; }
    .line { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #555; }
    .overdue { border-left-color: #c62828; background: #fdecea; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .badge { background: #c62828; color: #fff; border-radius: 3px; padding: 0 6px; font-size: 0.85em; }
    .edit summary { cursor: pointer; color: #555; font-size: 0.9em; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .undo { background: #fff8e1; padding: 8px 12px; display: flex; gap: 12px; align-items: center; }
    .undo form { margin: 0; }
    .filters { margin: 16px 0 0; display: flex; flex-wrap: wrap; gap: 8px; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${deleted ? `<div class="undo" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="/tasks/${deleted.id}/restore">${ret}<button>Undo</button></form></div>` : ''}
  <form method="post" action="/tasks">${ret}
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input name="due" type="date" aria-label="Due date">
    <button>Add</button>
  </form>
  <form method="get" action="/" class="filters" role="search">
    <input name="q" type="search" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtering ? `<a href="/">Clear</a> <span data-testid="shown">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  <ul>${shown.map((task) => row(task, ret, now)).join('')}</ul>
  ${filtering && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage };
