const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, on) {
  const overdue = isOverdue(task, on);
  const due = task.due ? `<span class="due">${overdue ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <details class="edit">
        <summary>Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit">
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
      <form method="post" action="/tasks/${task.id}/delete"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function undoBanner(task) {
  if (!task) return '';
  return `<form class="undo" method="post" action="/tasks/${task.id}/restore" role="status">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

function filterForm(tasks, { q = '', owner = '' }) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">Everyone</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * @param tasks every task in the store
 * @param options.filters `{ q, owner }` from the query string
 * @param options.deleted the task just deleted, to offer an undo
 * @param options.on the date overdue is measured against
 */
function renderPage(tasks, { filters = {}, deleted = null, on = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filters));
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
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; font-size: 0.9em; }
    .overdue { background: #fdecea; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .edit summary { cursor: pointer; color: #555; }
    .edit[open] form { display: inline-flex; gap: 6px; margin-left: 6px; }
    .filters, .undo { margin: 16px 0; }
    .undo { padding: 8px 12px; background: #fff4d6; border-radius: 6px; display: inline-block; }
    .empty { color: #666; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${undoBanner(deleted)}
  ${filterForm(tasks, filters)}
  ${shown.length ? `<ul>${shown.map((task) => row(task, on)).join('')}</ul>` : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
