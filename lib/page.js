const { PRIORITY_LABELS, SORTS, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The query string that keeps the current search and owner filter, plus any extra values. */
function viewQuery({ q, owner }, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `?${params}` : '';
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

function row(task, view, day) {
  const overdue = isOverdue(task, day);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const action = (name) => escape(`/tasks/${task.id}/${name}${viewQuery(view)}`);
  const due = task.due ? `<span class="due">${overdue ? '<strong>Overdue</strong> ' : ''}Due <time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(`/${viewQuery(view, { edit: task.id })}`)}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing">
      <form method="post" action="${escape(`/tasks/${task.id}/edit${viewQuery(view)}`)}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(`/${viewQuery(view)}`)}">Cancel</a>
      </form>
    </li>`;
}

function ownerTable(tasks, day) {
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td>
    </tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/** The page. `view` holds the search (q), the owner filter, the sort and the id being edited; `deleted` is the task to offer Undo for. */
function renderPage(tasks, { view = {}, deleted = null, day = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view), view.sort);
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const filtered = Boolean(view.q || view.owner);
  const undo = deleted ? `<form class="notice" role="status" method="post" action="${escape(`/tasks/${deleted.id}/restore${viewQuery(view)}`)}">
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
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    body > form { margin: 12px 0; }
    label { white-space: nowrap; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; }
    .owners { border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 3px 12px; text-align: right; border-bottom: 1px solid #ddd; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .notice { background: #eef3fb; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo}
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <form class="filters" method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search titles" placeholder="Search titles" value="${escape(view.q || '')}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !view.owner)}${owners.map((owner) => option(owner, owner, owner === view.owner)).join('')}</select>
    <label>Sort by <select name="sort">${Object.keys(SORTS).map((name) => option(name, SORTS[name].label, name === (view.sort || 'priority'))).join('')}</select></label>
    <button>Apply</button>
    ${filtered ? `<a href="/">Clear</a> <span>Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  ${shown.length ? `${ownerTable(shown, day)}
  <ul>${shown.map((task) => (task.id === Number(view.edit) ? editRow(task, view) : row(task, view, day))).join('')}</ul>`
    : `<p>${filtered ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewQuery };
