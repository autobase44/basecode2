const { PRIORITY_LABELS, filterTasks, isOverdue, owners, sortTasks, summary, today } = require('./tasks');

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
      ${task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>` : ''}
      <form method="post" action="/tasks/${task.id}/delete">${hidden}<button aria-label="Delete ${escape(task.title)}">Delete</button></form>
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
    </li>`;
}

/**
 * @param tasks every task in the store
 * @param options q / owner filter the list; deleted is a just-deleted task to offer undo for
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, now = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const back = `/${params.size ? `?${params}` : ''}`;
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
    li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; padding: 6px 0; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; }
    .overdue { background: #fdecea; border-left: 4px solid #c62828; padding-left: 8px; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .edit summary { cursor: pointer; color: #1565c0; }
    .edit[open] { flex-basis: 100%; }
    .notice { background: #fff8e1; padding: 8px 12px; display: flex; gap: 12px; align-items: center; }
    .notice form { margin: 0; }
    .filters { margin: 16px 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="/tasks/${deleted.id}/restore"><input type="hidden" name="back" value="${escape(back)}"><button>Undo</button></form></div>` : ''}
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
    <select name="owner" aria-label="Filter by owner"><option value="">Everyone</option>${ownerOptions}</select>
    <button>Filter</button>
    ${params.size ? '<a href="/">Clear</a>' : ''}
  </form>
  ${params.size ? `<p data-testid="showing">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${shown.map((task) => row(task, back, now)).join('')}</ul>
  ${shown.length ? '' : '<p>No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
