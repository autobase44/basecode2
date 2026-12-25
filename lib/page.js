const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, { on, query }) {
  const overdue = isOverdue(task, on);
  const action = (path) => `/tasks/${task.id}/${path}${query}`;
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-id="${task.id}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">Due ${escape(task.due)}</span>` : ''}
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <details class="edit">
        <summary>Edit</summary>
        <form method="post" action="${action('edit')}">
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

/** Query string that keeps the current search and owner filter across form posts. */
function keepQuery({ q, owner }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const text = params.toString();
  return text ? escape(`?${text}`) : '';
}

function undoBanner(task, query) {
  if (!task) return '';
  return `<div class="undo" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore${query}"><button>Undo</button></form></div>`;
}

/**
 * @param tasks all tasks
 * @param view { q, owner } filters, `deleted` the task just deleted (for Undo), `on` today's date
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, on = today() } = {}) {
  const counts = summary(tasks);
  const query = keepQuery({ q, owner });
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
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
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form, .undo form { margin: 0; display: inline; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 0.9em; }
    .overdue { border-left-color: #c62828; background: #fdecea; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .badge { background: #c62828; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; font-weight: 600; }
    .edit summary { cursor: pointer; color: #1565c0; }
    .edit[open] { flex-basis: 100%; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .undo { background: #fff8e1; border: 1px solid #f0d58c; padding: 8px 12px; margin: 12px 0; }
    .filters { margin: 16px 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undoBanner(deleted, query)}
  <form method="post" action="/tasks${query}">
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
    ${filtering ? `<a href="/">Clear</a> <span data-testid="showing">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  <ul>${shown.map((task) => row(task, { on, query })).join('')}</ul>
  ${shown.length ? '' : `<p>${filtering ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage };
