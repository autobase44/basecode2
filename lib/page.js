const { PRIORITY_LABELS, sortTasks, summary, isOverdue, filterTasks, owners, todayString } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

/** The current search and owner filter as a query string, so actions can return to the same view. */
const filterQuery = ({ q, owner }) => new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value)).toString();
const withQuery = (query, extra = '') => { const all = [query, extra].filter(Boolean).join('&'); return all ? `/?${all}` : '/'; };

function dueBadge(task, today) {
  if (!task.due) return '';
  return isOverdue(task, today)
    ? `<span class="due overdue">Overdue · ${escape(task.due)}</span>`
    : `<span class="due">Due ${escape(task.due)}</span>`;
}

function row(task, { today, query }) {
  const back = `<input type="hidden" name="back" value="${escape(query)}">`;
  return `<li class="${task.done ? 'done' : ''}${isOverdue(task, today) ? ' is-overdue' : ''}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle">${back}<button class="check" aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueBadge(task, today)}
      <span class="actions">
        <a href="${withQuery(query, `edit=${task.id}`)}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="/tasks/${task.id}/delete">${back}<button class="link" aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function editRow(task, { query }) {
  return `<li class="editing" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/edit" class="edit">
        <input type="hidden" name="back" value="${escape(query)}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" required>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date">
        <button>Save</button>
        <a href="${withQuery(query)}">Cancel</a>
      </form>
    </li>`;
}

function renderPage(tasks, { q = '', owner = '', edit = null, undo = null, today = todayString() } = {}) {
  const counts = summary(tasks);
  const query = filterQuery({ q, owner });
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
  const filtered = Boolean(q || owner);
  const ownerOptions = owners(tasks)
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const rows = shown.map((task) => (task.id === Number(edit) ? editRow(task, { query }) : row(task, { today, query }))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; max-width: 900px; }
    form { margin: 0; }
    .bar { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 3px solid transparent; }
    li .title { flex: 1 1 200px; }
    .done .title { text-decoration: line-through; color: #777; }
    .p5 { color: red; }
    .due { font-size: 0.9em; color: #555; }
    .is-overdue { border-left-color: #c62828; background: #fdecea; }
    .due.overdue { color: #fff; background: #c62828; padding: 1px 6px; border-radius: 4px; font-weight: 600; }
    .actions { display: flex; gap: 8px; }
    .link { background: none; border: none; color: #0645ad; cursor: pointer; padding: 0; font: inherit; text-decoration: underline; }
    .edit { display: flex; flex-wrap: wrap; gap: 8px; }
    .notice { background: #fff8e1; border: 1px solid #ffe082; padding: 8px 12px; display: flex; gap: 8px; align-items: center; }
    .muted { color: #666; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo ? `<div class="notice" data-testid="undo">Deleted “${escape(undo.title)}”.
    <form method="post" action="/tasks/${undo.id}/restore"><input type="hidden" name="back" value="${escape(query)}"><button class="link">Undo</button></form></div>` : ''}
  <form method="post" action="/tasks" class="bar">
    <input type="hidden" name="back" value="${escape(query)}">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="New task due date">
    <button>Add</button>
  </form>
  <form method="get" action="/" class="bar" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtered ? '<a href="/">Clear</a>' : ''}
  </form>
  ${filtered ? `<p class="muted" data-testid="showing">Showing ${shown.length} of ${tasks.length} tasks</p>` : ''}
  <ul>${rows || '<li class="muted">No tasks match.</li>'}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
