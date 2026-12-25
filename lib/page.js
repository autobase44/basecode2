const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter. */
function withFilter(path, { q, owner }, extra = {}) {
  const set = Object.entries({ q, owner, ...extra }).filter(([, value]) => value);
  return set.length ? `${path}?${new URLSearchParams(set)}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (current) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], value === String(current))).join('');

function dueLabel(task, day) {
  if (!task.due) return '';
  const badge = isOverdue(task, day) ? ' <strong class="badge">Overdue</strong>' : '';
  return `<span class="due">Due <time datetime="${task.due}">${task.due}</time>${badge}</span>`;
}

function row(task, filter, day) {
  const action = (name) => escape(withFilter(`/tasks/${task.id}/${name}`, filter));
  const classes = [task.done && 'done', isOverdue(task, day) && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task, day)}
      <a href="${escape(withFilter('/', filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, filter, { values = task, error = '' }) {
  return `<li>
      <form class="edit" method="post" action="${escape(withFilter(`/tasks/${task.id}/edit`, filter))}">
        <input name="title" aria-label="Title" value="${escape(values.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(values.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(values.priority)}</select>
        <label>Due <input type="date" name="due" value="${escape(values.due)}"></label>
        <button>Save</button>
        <a href="${escape(withFilter('/', filter))}">Cancel</a>
        ${error ? `<span role="alert">${escape(error)}</span>` : ''}
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Search</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, filter) {
  return `<form class="notice" role="status" method="post" action="${escape(withFilter(`/tasks/${task.id}/undo`, filter))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/**
 * view: q and owner filter the list, editing is { id, values?, error? } for the row being edited,
 * deleted is the task that was just deleted.
 */
function renderPage(tasks, { q = '', owner = '', editing = null, deleted = null, day = today() } = {}) {
  const counts = summary(tasks);
  const filter = { q, owner };
  const shown = sortTasks(filterTasks(tasks, filter));
  const rows = shown.map((task) => (editing && editing.id === task.id ? editRow(task, filter, editing) : row(task, filter, day)));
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
    form { margin: 0 0 16px; }
    .edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecec; border-left-color: #b00020; }
    .overdue .p5, .overdue .due, [role="alert"] { color: #b00020; }
    .badge { background: #b00020; color: white; border-radius: 4px; padding: 2px 6px; font-size: 0.8em; }
    .notice { background: #eef3fb; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoNotice(deleted, filter) : ''}
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter)}
  ${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withFilter };
