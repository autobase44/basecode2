const { PRIORITY_LABELS, sortTasks, filterTasks, owners, isOverdue, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

// Each form posts the current search and filter back so the page keeps them after saving.
const keep = (view) => `<input type="hidden" name="return" value="${escape(view.query)}">`;

function due(task, now) {
  if (!task.due) return '';
  const late = isOverdue(task, now);
  return `<span class="due${late ? ' overdue' : ''}" data-testid="due">${late ? 'Overdue · ' : 'Due '}${escape(task.due)}</span>`;
}

function row(task, view) {
  const late = isOverdue(task, view.now);
  return `<li class="${task.done ? 'done' : ''}${late ? ' late' : ''}" data-task-id="${task.id}">
      <div class="line">
        <form method="post" action="/tasks/${task.id}/toggle">${keep(view)}<button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
        <span class="title">${escape(task.title)}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${due(task, view.now)}
        <form method="post" action="/tasks/${task.id}/delete">${keep(view)}<button class="link" aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </div>
      <details>
        <summary aria-label="Edit ${escape(task.title)}">Edit</summary>
        <form class="edit" method="post" action="/tasks/${task.id}/edit">${keep(view)}
          <input name="title" value="${escape(task.title)}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
    </li>`;
}

function filters(tasks, view) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === view.owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(view.q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">Everyone</option>${ownerOptions}</select>
    <button>Filter</button>
    ${view.q || view.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoBanner(task, view) {
  if (!task) return '';
  return `<form method="post" action="/tasks/${task.id}/restore" class="undo" data-testid="undo">${keep(view)}
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

function renderPage(tasks, { q = '', owner = '', undo = null, now = today() } = {}) {
  const query = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
  const view = { q, owner, now, query };
  const counts = summary(tasks, now);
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
    li { padding: 6px 0; border-bottom: 1px solid #eee; }
    li .line { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    li form { margin: 0; }
    li details summary { cursor: pointer; color: #555; font-size: 0.9em; }
    .edit { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { font-size: 0.9em; color: #555; }
    .late { background: #fff1f0; border-left: 4px solid #d93025; padding-left: 8px; }
    .overdue { color: #b3261e; font-weight: 600; }
    .link { background: none; border: none; color: #b3261e; cursor: pointer; text-decoration: underline; padding: 0; }
    .filters, .undo { margin: 12px 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .undo { background: #fff8e1; padding: 8px 12px; border-radius: 4px; }
    .empty { color: #777; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(undo, view)}
  <form method="post" action="/tasks">${keep(view)}
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="New task due date">
    <button>Add</button>
  </form>
  ${filters(tasks, view)}
  <ul>${shown.map((task) => row(task, view)).join('')}</ul>
  ${shown.length ? '' : '<p class="empty">No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
