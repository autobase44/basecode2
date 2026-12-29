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
    /* --tap is the smallest height of anything you click, larger on phones and touch screens. */
    :root { --tap: 36px; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 1000px; margin: 0 auto; padding: 40px; color: #222; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0 0 24px; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0; }
    input, select, button, form a, .actions a { min-height: var(--tap); min-width: 0; padding: 6px 12px; font: inherit; border: 1px solid #8a8a8a; border-radius: 6px; }
    input, select { background: #fff; color: inherit; }
    button, form a, .actions a { display: inline-flex; align-items: center; justify-content: center; min-width: var(--tap); background: #f3f3f3; color: #222; text-decoration: none; cursor: pointer; touch-action: manipulation; }
    button:hover, form a:hover, .actions a:hover { background: #e4e4e4; }
    label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    [name="title"], [name="q"] { flex: 1 1 200px; }
    input[name="owner"] { flex: 0 1 150px; }
    select { max-width: 200px; }
    .filters { margin-top: 16px; padding-top: 16px; border-top: 1px solid #ddd; }
    .owners { margin: 24px 0; border-collapse: collapse; font-size: 0.9em; }
    .owners th, .owners td { padding: 6px 12px; text-align: right; border-bottom: 1px solid #ddd; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid #ddd; }
    li { display: flex; align-items: center; gap: 8px 16px; padding: 10px 12px 10px 8px; border-left: 4px solid transparent; border-bottom: 1px solid #ddd; }
    li button[aria-label^="Toggle"] { width: var(--tap); padding: 0; }
    li.editing form { flex: 1; min-width: 0; }
    .title, .owner { overflow-wrap: anywhere; }
    .priority, .due { white-space: nowrap; }
    .owner { flex: none; max-width: 150px; }
    .owner:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; }
    .actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    .notice, .error { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 24px; padding: 12px 16px; border-radius: 6px; background: #eef2f7; overflow-wrap: anywhere; }
    .error { background: #fdecea; color: #b3261e; }
    .filters + p { margin-top: 24px; }
    @media (max-width: 900px), (pointer: coarse) { :root { --tap: 44px; } }
    @media (max-width: 900px) {
      body { padding: 24px 16px; }
      [name="title"], [name="q"] { flex-basis: 100%; }
      input[name="owner"], select, label, label input { flex: 1 1 120px; max-width: none; }
      .owner { max-width: 100%; }
      .owners { width: 100%; }
      /* The toggle sits beside the title, with the details and actions lined up below it. */
      li:not(.editing) { position: relative; flex-wrap: wrap; row-gap: 4px; padding-left: 64px; }
      li:not(.editing) > form { position: absolute; top: 10px; left: 8px; }
      .title { flex: 1 0 100%; padding-top: 10px; }
      .actions { flex: 1 0 100%; justify-content: flex-end; margin-top: 4px; }
      .editing label { flex-basis: 100%; }
    }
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
