const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The address of `path` with the filled-in parameters, so the filters survive every action. */
function url(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function dueLabel(task, day) {
  if (!task.due) return '';
  return `<span class="due">${isOverdue(task, day) ? 'Overdue, was due' : 'Due'} <time datetime="${task.due}">${task.due}</time></span>`;
}

function row(task, filters, day) {
  const action = (name) => escape(url(`/tasks/${task.id}/${name}`, filters));
  const classes = [task.done && 'done', isOverdue(task, day) && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task, day)}
      <a class="edit" href="${escape(url('/', { ...filters, edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, filters) {
  return `<li class="editing">
      <form method="post" action="${escape(url(`/tasks/${task.id}/edit`, filters))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(url('/', filters))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search titles" placeholder="Search titles" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${options}</select>
    <button>Search</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, filters) {
  return `<form class="notice" role="status" method="post" action="${escape(url(`/tasks/${task.id}/restore`, filters))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** `edit` is the id of the task being edited, `deleted` the task that was just deleted. */
function renderPage(tasks, { q = '', owner = '', edit = null, deleted = null, day = today() } = {}) {
  const counts = summary(tasks);
  const filters = { q, owner };
  const rows = sortTasks(filterTasks(tasks, filters))
    .map((task) => (task.id === Number(edit) ? editRow(task, filters) : row(task, filters, day)));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    body > form { margin: 0 0 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .overdue .p5 { color: #b3261e; }
    .notice { background: #eee; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoNotice(deleted, filters) : ''}
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filters)}
  ${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, url };
