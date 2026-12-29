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
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}${overdue ? '<strong class="badge">Overdue</strong>' : ''}
      <span class="actions">
        <a href="${escape(withView('/', view, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing" data-id="${task.id}">
      <form method="post" action="${escape(withView(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" aria-label="Due date" value="${task.due}">
        <button>Save</button>
        <a href="${escape(withView('/', view))}">Cancel</a>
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
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${options}</select>
    <label>Sort by <select name="sort" onchange="this.form.submit()">${sorts}</select></label>
    <button>Search</button>
    ${active ? `<a href="/">Clear</a> <span data-testid="shown">Showing ${shown} of ${tasks.length}</span>` : ''}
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
    Deleted “${escape(deleted.title)}”. <button>Undo</button>
  </form>` : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    form { margin: 0 0 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    label { white-space: nowrap; }
    .title { overflow-wrap: anywhere; }
    .actions { display: flex; align-items: center; gap: 8px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #8c1d18; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 2px 6px; font-size: 0.8em; }
    table { border-collapse: collapse; font-size: 0.9em; }
    th, td { padding: 4px 12px 4px 0; text-align: right; border-bottom: 1px solid #ddd; }
    th:first-child { text-align: left; overflow-wrap: anywhere; }
    tbody th { font-weight: normal; }
    .late { color: #b3261e; font-weight: bold; }
    .undo { background: #eee; padding: 8px 12px; width: fit-content; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo}
  <form method="post" action="/tasks">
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
