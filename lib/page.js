const { PRIORITY_LABELS, SORTS, filterTasks, isOverdue, listOwners, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function urlFor(path, { q = '', owner = '' } = {}, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

/** The inputs shared by the add form and the edit row. */
function fields({ title = '', owner = '', priority = 3, due = '' }, autofocus = false) {
  const priorities = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === Number(priority))).join('');
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" required${autofocus ? ' autofocus' : ''}>
      <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
      <select name="priority" aria-label="Priority">${priorities}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function editRow(task, filters) {
  return `<li id="task-${task.id}" class="editing">
      <form method="post" action="${escape(urlFor(`/tasks/${task.id}/edit`, filters))}">
      ${fields(task, true)}
      <button>Save</button>
      <a href="${escape(urlFor('/', filters))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filters, date) {
  const overdue = isOverdue(task, date);
  const action = (name) => escape(urlFor(`/tasks/${task.id}/${name}`, filters));
  const due = task.due
    ? `<span class="due">${overdue ? '<strong class="badge">Overdue</strong> ' : ''}Due <time datetime="${task.due}">${formatDate(task.due)}</time></span>` : '';
  return `<li id="task-${task.id}" class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <span class="actions">
        <a href="${escape(urlFor('/', filters, { edit: task.id }))}#task-${task.id}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function ownerTable(tasks, date) {
  const line = ({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`;
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${ownerSummary(tasks, date).map(line).join('')}</tbody>
  </table>`;
}

/**
 * `editId` shows that task as a form, `deleted` is the task to offer undo for,
 * and `error` with `draft` shows a refused form again with what was typed.
 */
function renderPage(tasks, { filters = {}, sort = 'priority', editId = null, deleted = null, error = '', draft = null, date = today() } = {}) {
  const { q = '', owner = '' } = filters;
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filters), sort);
  const filtering = Boolean(q.trim() || owner);
  const owners = listOwners(owner ? [...tasks, { owner }] : tasks);
  const rows = shown.map((task) => (task.id === editId ? editRow({ ...task, ...draft }, filters) : row(task, filters, date))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; }
    .actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    label { display: inline-block; }
    .filters { margin-top: 16px; }
    .owners { margin-top: 16px; border-collapse: collapse; font-size: 0.9em; }
    .owners th, .owners td { padding: 3px 12px; text-align: right; border-bottom: 1px solid #ddd; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .notice, .error { display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: #eef2f7; }
    .notice { margin: 16px 0; }
    .notice form { margin: 0; }
    .error { background: #fdecea; color: #b3261e; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="${escape(urlFor(`/tasks/${deleted.id}/restore`, filters))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(urlFor('/tasks', filters))}" class="add">
    ${fields(editId === null && draft ? draft : {})}
    <button>Add</button>
  </form>
  <form method="get" action="/" class="filters" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.requestSubmit()">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <label>Sort by <select name="sort" onchange="this.form.requestSubmit()">${Object.keys(SORTS).map((name) => option(name, SORTS[name].label, name === sort)).join('')}</select></label>
    <button>Search</button>
    ${filtering ? `<a href="/">Clear</a> <span data-testid="shown">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  ${shown.length ? `${ownerTable(shown, date)}
  <ul>${rows}</ul>` : `<p>${filtering ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, urlFor };
