const { PRIORITY_LABELS, SORT_LABELS, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter, plus any extra parameters. */
function withView(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams();
  Object.entries({ q, owner, ...extra }).forEach(([key, value]) => { if (value) params.set(key, value); });
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, view) {
  const action = (name) => escape(withView(`/tasks/${task.id}/${name}`, view));
  const overdue = isOverdue(task, view.day);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const due = task.due ? `<span class="due">Due <time>${task.due}</time></span>` : '';
  return `<li class="${classes}" data-id="${task.id}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="details">
        <span class="title">${escape(task.title)}</span>
        <span class="owner">${escape(task.owner)}</span>
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${due}${overdue ? '<strong class="badge">Overdue</strong>' : ''}
      </div>
      <div class="actions">
        <a class="button" href="${escape(withView('/', view, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </div>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing" data-id="${task.id}">
      <form class="fields" method="post" action="${escape(withView(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" aria-label="Due date" value="${task.due}">
        <button>Save</button>
        <a class="button" href="${escape(withView('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, view, shown) {
  // Keep the chosen owner in the list even after their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((owner) => `<option value="${escape(owner)}"${owner === view.owner ? ' selected' : ''}>${escape(owner)}</option>`).join('');
  const sorts = Object.entries(SORT_LABELS)
    .map(([value, label]) => `<option value="${value}"${value === view.sort ? ' selected' : ''}>${label}</option>`).join('');
  const active = view.q || view.owner;
  return `<form class="fields" method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${options}</select>
    <label>Sort by <select name="sort" onchange="this.form.submit()">${sorts}</select></label>
    <button>Search</button>
    ${active ? `<a class="button" href="/">Clear</a> <span data-testid="shown">Showing ${shown} of ${tasks.length}</span>` : ''}
  </form>`;
}

function ownerTable(tasks, day) {
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner) || 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table data-testid="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/**
 * The whole page. Options: `q` and `owner` filter the list, `sort` is a key of SORT_LABELS, `edit` is the id of the task being
 * edited, `deleted` is a just-deleted task to offer undo for, `day` is today as YYYY-MM-DD.
 */
function renderPage(tasks, { q = '', owner = '', sort = 'priority', edit = '', deleted = null, day = today() } = {}) {
  const view = { q, owner, sort, day };
  const counts = summary(tasks);
  const visible = sortTasks(filterTasks(tasks, view), sort);
  const rows = visible.map((task) => (task.id === Number(edit) ? editRow(task, view) : row(task, view))).join('');
  const undo = deleted ? `<form class="undo" role="status" method="post" action="${escape(withView(`/tasks/${deleted.id}/restore`, view))}">
    <span class="title">Deleted “${escape(deleted.title)}”.</span> <button>Undo</button>
  </form>` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 960px; margin: 0 auto; padding: 40px 24px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0 0 24px; }
    form { margin: 0; }
    input, select, button, .button { font: inherit; min-height: 36px; padding: 6px 10px; border: 1px solid #8a8a8a; border-radius: 6px; background: #fff; color: inherit; }
    input, select { min-width: 0; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; min-width: 44px; padding: 6px 14px; background: #f2f2f2; text-decoration: none; cursor: pointer; }
    button:hover, .button:hover { background: #e4e4e4; }
    label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    label input, label select { flex: 1; }
    .fields { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
    .fields > [name="title"], .fields > [name="q"] { flex: 1 1 180px; }
    .fields > input[name="owner"] { flex: 1 1 140px; }
    ul { list-style: none; margin: 24px 0 0; padding: 0; }
    li { display: flex; align-items: center; gap: 16px; padding: 12px; border-left: 4px solid transparent; border-bottom: 1px solid #ddd; }
    .details { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 4px 16px; min-width: 0; }
    .title { min-width: 0; overflow-wrap: anywhere; }
    .owner:empty { display: none; }
    .actions { display: flex; gap: 8px; }
    .editing .fields { flex: 1; margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #8c1d18; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 2px 6px; font-size: 0.8em; }
    table { margin-top: 24px; border-collapse: collapse; font-size: 0.9em; }
    th, td { padding: 8px 0 8px 24px; text-align: right; border-bottom: 1px solid #ddd; }
    th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    tbody th { font-weight: normal; }
    .late { color: #b3261e; font-weight: bold; }
    .undo { display: flex; align-items: center; gap: 16px; width: fit-content; margin-bottom: 24px; padding: 8px 8px 8px 16px; border-radius: 6px; background: #eee; }
    /* Phones, and any touch screen: 44px is the smallest size that is easy to tap. */
    @media (max-width: 700px), (pointer: coarse) {
      input, select, button, .button { min-height: 44px; }
    }
    @media (max-width: 700px) {
      body { padding: 24px 16px; }
      .fields { margin-bottom: 24px; }
      .fields > * { flex: 1 1 auto; }
      .fields > [name="title"], .fields > [name="q"] { flex-basis: 100%; }
      .fields > input[name="owner"] { flex-basis: 40%; }
      .editing [type="date"] { flex-basis: 100%; }
      table { width: 100%; }
      li { flex-wrap: wrap; gap: 12px; padding: 16px 8px; }
      .details { flex-basis: calc(100% - 60px); }
      .actions { width: 100%; padding-left: 56px; }
      .undo { width: auto; justify-content: space-between; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo}
  <form class="fields" method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="New task owner" placeholder="Owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, view, visible.length)}
  ${visible.length ? `${ownerTable(visible, day)}
  <ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withView };
