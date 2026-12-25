const { PRIORITY_LABELS, sortTasks, filterTasks, owners, isOverdue, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

// Each row form sends back the current search so the list stays filtered after the action.
const returnField = (back) => `<input type="hidden" name="return" value="${escape(back)}">`;

function row(task, { on, back }) {
  const overdue = isOverdue(task, on);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const due = task.due
    ? `<span class="due">Due ${escape(task.due)}${overdue ? ' <strong class="badge">Overdue</strong>' : ''}</span>`
    : '';
  return `<li class="${classes}" data-id="${task.id}">
      <div class="view">
        <form method="post" action="/tasks/${task.id}/toggle">${returnField(back)}<button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
        <span class="title">${escape(task.title)}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${due}
        <form method="post" action="/tasks/${task.id}/delete" class="delete">${returnField(back)}<button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </div>
      <details class="edit">
        <summary>Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit" aria-label="Edit ${escape(task.title)}">
          ${returnField(back)}
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<div class="undo" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore">${returnField(back)}<button>Undo</button></form></div>`;
}

function filterForm(tasks, { q, owner }) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">Everyone</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * @param tasks every task in the store
 * @param options.q search text, options.owner owner filter, options.deleted the task just deleted (shows Undo),
 *   options.today YYYY-MM-DD used to decide what is overdue
 */
function renderPage(tasks, { q = '', owner = '', deleted = null, today: on = today() } = {}) {
  const counts = summary(tasks, on);
  const params = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
  const back = params ? `?${params}` : '';
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const list = shown.length
    ? `<ul>${shown.map((task) => row(task, { on, back })).join('')}</ul>`
    : '<p class="empty">No tasks match.</p>';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { padding: 6px 8px; border-radius: 4px; }
    li .view { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    form { margin: 0; }
    .filters, .undo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 16px 0; }
    .undo { background: #fff6d6; padding: 8px 12px; border-radius: 4px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #555; font-size: 0.9em; }
    .overdue { background: #fdecec; border-left: 4px solid #c62828; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .badge { background: #c62828; color: #fff; border-radius: 3px; padding: 1px 6px; font-size: 0.85em; }
    .delete { margin-left: auto; }
    .edit summary { cursor: pointer; color: #555; font-size: 0.9em; margin-top: 4px; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  <form method="post" action="/tasks">
    ${returnField(back)}
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, { q, owner })}
  ${undoBanner(deleted, back)}
  ${list}
</body>
</html>`;
}

module.exports = { renderPage };
