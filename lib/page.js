const { PRIORITY_LABELS, SORT_LABELS, filterTasks, isOverdue, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** `path` with the non-empty `params` as its query string. */
function viewUrl(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], value === String(selected))).join('');

function row(task, view) {
  const overdue = isOverdue(task);
  const title = escape(task.title);
  const action = (name) => escape(viewUrl(`/tasks/${task.id}/${name}`, view));
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">Due <time datetime="${task.due}">${task.due}</time></span>` : ''}
      ${overdue ? '<strong class="badge">Overdue</strong>' : ''}
      <span class="actions">
        <a href="${escape(viewUrl('/', { ...view, edit: task.id }))}" class="button" aria-label="Edit ${title}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${title}">Delete</button></form>
      </span>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing">
      <form method="post" action="${escape(viewUrl(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input name="due" type="date" value="${escape(task.due)}"></label>
        <button>Save</button>
        <a class="button" href="${escape(viewUrl('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, view, sort) {
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search titles" placeholder="Search titles" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !view.owner)}${owners.map((owner) => option(owner, owner, owner === view.owner)).join('')}</select>
    <label>Sort by <select name="sort">${Object.keys(SORT_LABELS).map((value) => option(value, SORT_LABELS[value], value === sort)).join('')}</select></label>
    <button>Apply</button>
    ${view.q || view.owner ? '<a class="button" href="/">Clear</a>' : ''}
  </form>`;
}

function ownerTable(tasks) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/**
 * view: the active search and owner. sort: a key of SORT_LABELS. editing: the task whose row is a form.
 * deleted: the task to offer an undo for. error: why the last change was refused.
 */
function renderPage(tasks, { view = { q: '', owner: '' }, sort = 'priority', editing = null, deleted = null, error = '' } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view), sort);
  const rows = shown.map((task) => (editing && editing.id === task.id ? editRow(editing, view) : row(task, view))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { --control: 36px; font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    ul { list-style: none; padding: 0; margin: 24px 0 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 10px 12px; border-left: 4px solid transparent; border-bottom: 1px solid #ddd; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 16px; }
    li form { margin: 0; }
    label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    input, select, button, .button { box-sizing: border-box; min-width: 0; min-height: var(--control); padding: 4px 10px; border: 1px solid #888; border-radius: 6px; background: #fff; color: inherit; font: inherit; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; min-width: var(--control); padding: 4px 14px; background: #f3f3f3; text-decoration: none; cursor: pointer; }
    li:not(.editing) > form button { padding: 0; }
    .title { overflow-wrap: anywhere; min-width: 0; }
    .owner:empty { display: none; }
    .actions { display: flex; align-items: center; gap: 12px; margin-left: auto; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .p5, .overdue .due { color: #b3261e; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; }
    .owners { border-collapse: collapse; font-size: 0.9em; }
    .owners th, .owners td { padding: 8px 12px; text-align: right; border-bottom: 1px solid #ddd; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .notice, .error { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 12px; margin: 0 0 16px; background: #eef1f5; }
    .notice form { margin: 0; }
    .error { background: #fdecea; color: #b3261e; }
    @media (pointer: coarse) { body { --control: 44px; } }
    @media (max-width: 700px) {
      body { --control: 44px; margin: 16px; }
      input[name="title"], input[type="search"] { flex: 1 1 100%; }
      input[name="owner"], select, label, input[type="date"] { flex: 1 1 auto; }
      input[name="owner"] { width: 8em; }
      .title { flex: 1 0 calc(100% - 60px); max-width: calc(100% - 60px); }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”
    <form method="post" action="${escape(viewUrl(`/tasks/${deleted.id}/restore`, view))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(viewUrl('/tasks', view))}">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input name="due" type="date"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, view, sort)}
  ${ownerTable(shown)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewUrl };
