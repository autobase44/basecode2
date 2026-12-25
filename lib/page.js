const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, todayString } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current search and owner filter as a query string, so actions keep them. */
function filterQuery({ q = '', owner = '' }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (owner) params.set('owner', owner);
  const text = params.toString();
  return text ? `?${text}` : '';
}

function dueLabel(task, today) {
  if (!task.due) return '';
  const overdue = isOverdue(task, today);
  return `<span class="due${overdue ? ' late' : ''}">${overdue ? 'Overdue · ' : ''}due ${escape(task.due)}</span>`;
}

function row(task, today, qs) {
  const name = escape(task.title);
  const classes = [task.done && 'done', isOverdue(task, today) && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}" data-id="${task.id}">
      <div class="line">
        <form method="post" action="/tasks/${task.id}/toggle${qs}"><button aria-label="Toggle ${name}">${task.done ? '✓' : '○'}</button></form>
        <span class="title">${name}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${dueLabel(task, today)}
        <form method="post" action="/tasks/${task.id}/delete${qs}"><button class="link" aria-label="Delete ${name}">Delete</button></form>
      </div>
      <details class="edit">
        <summary aria-label="Edit ${name}">Edit</summary>
        <form method="post" action="/tasks/${task.id}/edit${qs}">
          <input name="title" value="${name}" aria-label="Title" required>
          <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
          <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
          <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
          <button>Save</button>
        </form>
      </details>
    </li>`;
}

function undoBanner(task, qs) {
  if (!task) return '';
  return `<div class="undo" role="status" data-testid="undo">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore${qs}"><button>Undo</button></form>
  </div>`;
}

function filterForm(tasks, { q = '', owner = '' }) {
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function renderPage(tasks, { q = '', owner = '', undo = null, today = todayString() } = {}) {
  const counts = summary(tasks);
  const qs = filterQuery({ q, owner });
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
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
    li { padding: 6px 0; border-bottom: 1px solid #eee; }
    li .line { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .due { color: #666; }
    .overdue { background: #fff1f0; border-left: 4px solid #d93025; padding-left: 8px; }
    .due.late { color: #d93025; font-weight: 600; }
    .edit summary { cursor: pointer; color: #555; font-size: 0.9em; }
    .edit form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    button.link { background: none; border: none; color: #a00; cursor: pointer; padding: 0; }
    .undo { display: flex; align-items: center; gap: 8px; background: #fff8e1; padding: 8px 12px; margin: 12px 0; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks${qs}">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="Due date">
    <button>Add</button>
  </form>
  ${undoBanner(undo, qs)}
  ${filterForm(tasks, { q, owner })}
  ${filtering ? `<p data-testid="showing">Showing ${shown.length} of ${tasks.length}</p>` : ''}
  <ul>${shown.map((task) => row(task, today, qs)).join('')}</ul>
  ${shown.length ? '' : `<p>${filtering ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, filterQuery };
