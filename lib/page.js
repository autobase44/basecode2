const { PRIORITY_LABELS, filterTasks, isOverdue, owners, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, day) {
  const overdue = isOverdue(task, day);
  const form = `edit-${task.id}`;
  const label = escape(task.title);
  return `<li class="${task.done ? 'done' : ''}${overdue ? ' overdue' : ''}" data-task-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form id="${form}" method="post" action="/tasks/${task.id}/edit"></form>
      <input form="${form}" class="title" name="title" value="${label}" aria-label="Title of ${label}" required>
      <input form="${form}" class="owner" name="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner of ${label}">
      <select form="${form}" class="priority p${task.priority}" name="priority" aria-label="Priority of ${label}">${priorityOptions(task.priority)}</select>
      <input form="${form}" type="date" name="dueDate" value="${escape(task.dueDate)}" aria-label="Due date of ${label}">
      <span class="badge-slot">${overdue ? '<span class="badge">Overdue</span>' : ''}</span>
      <button form="${form}" aria-label="Save ${label}">Save</button>
      <form method="post" action="/tasks/${task.id}/delete"><button aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function filterBar(tasks, { q, owner }) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">Everyone</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task) {
  if (!task) return '';
  return `<form method="post" action="/tasks/${task.id}/restore" class="notice" role="status">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/**
 * @param {object[]} tasks every task in the store
 * @param {{q?: string, owner?: string, undo?: object, day?: string}} view
 *   the search text and owner filter, the just-deleted task to offer undo for, and today's date
 */
function renderPage(tasks, { q = '', owner = '', undo = null, day = today() } = {}) {
  const counts = summary(tasks, day);
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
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
    li form { margin: 0; }
    li input, li select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    li input:hover, li input:focus, li select:hover, li select:focus { border-color: #bbb; background: #fff; }
    li .title { flex: 1 1 200px; }
    li .owner { width: 8em; }
    .done .title { text-decoration: line-through; color: #888; }
    .p5 { color: red; }
    .overdue { border-left-color: #c62828; background: #fdecea; }
    .badge-slot { width: 5.5em; }
    .badge { background: #c62828; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; font-weight: 600; }
    .filters { margin: 16px 0 0; display: flex; gap: 8px; align-items: center; }
    .notice { background: #fff8e1; border: 1px solid #f0d58a; padding: 8px 12px; display: inline-block; margin: 12px 0 0; }
    .empty { color: #777; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="dueDate" aria-label="Due date">
    <button>Add</button>
  </form>
  ${undoNotice(undo)}
  ${filterBar(tasks, { q, owner })}
  <ul>${shown.map((task) => row(task, day)).join('')}</ul>
  ${shown.length ? '' : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
