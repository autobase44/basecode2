const { PRIORITY_LABELS, sortTasks, filterTasks, owners, isOverdue, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, back, date) {
  const overdue = isOverdue(task, date);
  const label = escape(task.title);
  const backField = `<input type="hidden" name="back" value="${escape(back)}">`;
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-id="${task.id}">
      <form method="post" action="/tasks/${task.id}/toggle">${backField}<button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form method="post" action="/tasks/${task.id}/edit" class="edit">${backField}
        <input name="title" class="title" value="${label}" aria-label="Title of ${label}" required>
        <input name="owner" class="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner of ${label}">
        <select name="priority" class="priority p${task.priority}" aria-label="Priority of ${label}">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${label}">
        ${overdue ? '<span class="badge">Overdue</span>' : ''}
        <button aria-label="Save ${label}">Save</button>
      </form>
      <form method="post" action="/tasks/${task.id}/delete">${backField}<button aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function undoBanner(task, back) {
  if (!task) return '';
  return `<form method="post" action="/tasks/${task.id}/restore" class="undo" role="status">
    <input type="hidden" name="back" value="${escape(back)}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** The page. `view` carries the search (`q`), the owner filter, the just-deleted task and today's date. */
function renderPage(tasks, { q = '', owner = '', deleted = null, date = today() } = {}) {
  const counts = summary(tasks, date);
  const params = new URLSearchParams(Object.entries({ q, owner }).filter(([, value]) => value));
  const back = params.size ? `/?${params}` : '/';
  const shown = sortTasks(filterTasks(tasks, { q, owner }));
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
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .edit input, .edit select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    .edit input:hover, .edit input:focus, .edit select:hover, .edit select:focus { border-color: #aaa; background: #fff; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { border-left-color: #c00; background: #fff0f0; }
    .badge { background: #c00; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.85em; }
    .undo { background: #fff8dc; padding: 8px 12px; display: inline-block; }
    .filters { margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(deleted, back)}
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
  <ul>${shown.map((task) => row(task, back, date)).join('')}</ul>
  ${shown.length ? '' : '<p>No tasks match.</p>'}
</body>
</html>`;
}

module.exports = { renderPage };
