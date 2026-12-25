const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function link(path, { q, owner } = {}, extra = {}) {
  const query = new URLSearchParams({ ...(q && { q }), ...(owner && { owner }), ...extra }).toString();
  return query ? `${path}?${query}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, filters, day) {
  const overdue = isOverdue(task, day);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const action = (name) => escape(link(`/tasks/${task.id}/${name}`, filters));
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : ''}
      <a href="${escape(link('/', filters, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, filters) {
  return `<li class="editing">
      <form method="post" action="${escape(link(`/tasks/${task.id}/edit`, filters))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input name="due" type="date" aria-label="Due date" value="${task.due}">
        <button>Save</button>
        <a href="${escape(link('/', filters))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * `filters` is the search text `q` and the `owner`, `editId` the task being edited,
 * `deleted` a task just deleted that can be brought back, `error` a message to show.
 */
function renderPage(tasks, { filters: { q = '', owner = '' } = {}, editId = null, deleted = null, error = '', day = today() } = {}) {
  const filters = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filters));
  const rows = shown.map((task) => (task.id === Number(editId) ? editRow(task, filters) : row(task, filters, day))).join('');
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
    form { margin: 12px 0; }
    .title, .owner { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: bold; }
    .notice form { display: inline; }
    .error { color: #b3261e; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”. <form method="post" action="${escape(link(`/tasks/${deleted.id}/restore`, filters))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(link('/tasks', filters))}">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input name="due" type="date"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filters)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { link, renderPage };
