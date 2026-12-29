const { PRIORITY_LABELS, SORT_LABELS, dayString, filterTasks, isOverdue, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter. */
function withFilter(path, { q = '', owner = '' } = {}, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function formatDay(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function dueLabel(task, today) {
  if (!task.due) return '';
  const late = isOverdue(task, today);
  return `<span class="due">${late ? '<strong class="badge">Overdue</strong> ' : ''}<time datetime="${task.due}">Due ${formatDay(task.due)}</time></span>`;
}

function editRow(task, view) {
  return `<li id="task-${task.id}" class="editing">
      <form class="fields" method="post" action="${escape(withFilter(`/tasks/${task.id}/edit`, view))}">
        <label>Title <input name="title" value="${escape(task.title)}" required autofocus></label>
        <label>Owner <input name="owner" value="${escape(task.owner)}"></label>
        <label>Priority <select name="priority">${priorityOptions(task.priority)}</select></label>
        <label>Due date <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(withFilter('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, view, today) {
  if (task.id === Number(view.edit)) return editRow(task, view);
  const state = [task.done && 'done', isOverdue(task, today) && 'overdue'].filter(Boolean).join(' ');
  const action = (name) => escape(withFilter(`/tasks/${task.id}/${name}`, view));
  return `<li id="task-${task.id}" class="${state}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      ${dueLabel(task, today)}
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      <span class="actions">
        <a href="${escape(withFilter('/', view, { edit: task.id }))}#task-${task.id}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function filterForm(tasks, view, shown) {
  const { q = '', owner = '', sort = 'priority' } = view;
  // The chosen owner stays in the list even when their last task is gone, so the filter never hides itself.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const sorts = Object.entries(SORT_LABELS)
    .map(([value, label]) => `<option value="${value}"${value === sort ? ' selected' : ''}>${label}</option>`).join('');
  return `<form class="fields" method="get" action="/" role="search">
    <label>Search <input type="search" name="q" value="${escape(q)}" placeholder="Search titles"></label>
    <label>Show tasks of <select name="owner" onchange="this.form.requestSubmit()"><option value="">Everyone</option>${options}</select></label>
    <label>Sort by <select name="sort" onchange="this.form.requestSubmit()">${sorts}</select></label>
    <button>Search</button>
    ${q || owner ? `<a href="/">Clear</a> <span data-testid="shown">Showing ${shown} of ${tasks.length}</span>` : ''}
  </form>`;
}

function ownerTable(tasks, today) {
  const rows = ownerSummary(tasks, today).map(({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(owner) || 'No owner'}</th>
      <td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

/** `view` holds the search `q`, the `owner` filter, the `sort` order, the id to `edit` and the `deleted` task to offer an undo for. */
function renderPage(tasks, view = {}, today = dayString()) {
  const counts = summary(tasks);
  const visible = sortTasks(filterTasks(tasks, view), view.sort);
  const { deleted } = view;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; margin: 40px auto; padding: 0 20px; max-width: 960px; color: #222; }
    form { margin: 0; }
    input, select, button { font: inherit; padding: 6px 8px; max-width: 100%; }
    button { cursor: pointer; }
    a { color: #1a56b0; }
    .fields { display: flex; flex-wrap: wrap; gap: 12px; align-items: end; margin-bottom: 16px; }
    .fields label { display: grid; gap: 4px; font-size: 14px; color: #555; min-width: 0; }
    .fields a, .fields > span { padding: 7px 0; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 8px; border-bottom: 1px solid #ddd; border-left: 4px solid transparent; }
    .title { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
    .owner { overflow-wrap: anywhere; }
    .actions { display: flex; align-items: center; gap: 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: #c00; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #8c1d18; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 2px 6px; font-size: 13px; }
    .owners { border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 3px 16px 3px 0; text-align: right; font-variant-numeric: tabular-nums; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners thead th { color: #555; font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .editing { background: #f3f6fb; }
    .editing .fields { margin: 0; }
    .notice { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 10px 12px; background: #222; color: #fff; border-radius: 6px; margin-bottom: 16px; overflow-wrap: anywhere; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? `<div class="notice" role="status">Deleted "${escape(deleted.title)}"
    <form method="post" action="${escape(withFilter(`/tasks/${deleted.id}/restore`, view))}"><button>Undo</button></form></div>` : ''}
  <form class="fields" method="post" action="/tasks">
    <label>New task <input name="title" required></label>
    <label>Owner <input name="owner"></label>
    <label>Priority <select name="priority">${priorityOptions(3)}</select></label>
    <label>Due date <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, view, visible.length)}
  ${visible.length ? `${ownerTable(visible, today)}
  <ul>${visible.map((task) => row(task, view, today)).join('')}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withFilter };
