const { PRIORITY_LABELS, sortTasks, filterTasks, owners, summary, isOverdue, todayString } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** Hidden fields that carry the current search and owner filter through a form post. */
const keepFilters = ({ q, owner }) => `<input type="hidden" name="filter_q" value="${escape(q)}"><input type="hidden" name="filter_owner" value="${escape(owner)}">`;

function row(task, filters, today) {
  const overdue = isOverdue(task, today);
  const label = escape(task.title);
  const action = (path, text, aria) => `<form method="post" action="/tasks/${task.id}/${path}">${keepFilters(filters)}<button aria-label="${aria}">${text}</button></form>`;
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-task-id="${task.id}">
      ${action('toggle', task.done ? '✓' : '○', `Toggle ${label}`)}
      <span class="title">${label}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">Due ${escape(task.due)}</span>` : ''}
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <details class="edit">
        <summary aria-label="Edit ${label}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">
          ${keepFilters(filters)}
          <input name="title" value="${label}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      ${action('delete', 'Delete', `Delete ${label}`)}
    </li>`;
}

function undoBanner(task, filters) {
  if (!task) return '';
  return `<div class="undo" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore">${keepFilters(filters)}<button>Undo</button></form>
  </div>`;
}

function renderPage(tasks, { q = '', owner = '', undoTask = null, today = todayString() } = {}) {
  const filters = { q, owner };
  const counts = summary(tasks, today);
  const shown = sortTasks(filterTasks(tasks, filters));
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
    li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #555; }
    li.overdue { border-left-color: #c00; background: #fff1f0; }
    li.overdue .due { color: #c00; font-weight: 600; }
    .badge { background: #c00; color: #fff; border-radius: 4px; padding: 0 6px; font-size: 0.85em; }
    .edit summary { cursor: pointer; color: #06c; }
    .edit[open] { flex-basis: 100%; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .undo { display: flex; gap: 8px; align-items: baseline; background: #fffbe6; border: 1px solid #e6d27a; padding: 8px 12px; margin: 12px 0; }
    .undo form { margin: 0; }
    .filters { margin: 16px 0 0; display: flex; flex-wrap: wrap; gap: 8px; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(undoTask, filters)}
  <form method="post" action="/tasks">
    ${keepFilters(filters)}
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="New task due date">
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtering ? '<a href="/">Clear</a>' : ''}
  </form>
  ${filtering ? `<p data-testid="shown">Showing ${shown.length} of ${tasks.length} tasks</p>` : ''}
  <ul>${shown.map((task) => row(task, filters, today)).join('')}</ul>
  ${filtering && !shown.length ? '<p>No tasks match.</p>' : ''}
</body>
</html>`;
}

module.exports = { renderPage };
