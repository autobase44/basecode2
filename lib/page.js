const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function viewUrl(path, { q, owner } = {}, extra = {}) {
  const query = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

function dueLabel(task, day) {
  if (!task.due) return '';
  const overdue = isOverdue(task, day);
  return `<span class="due">${overdue ? '<strong>Overdue</strong>, due' : 'Due'} <time datetime="${task.due}">${task.due}</time></span>`;
}

function row(task, view, day) {
  const action = (name) => escape(viewUrl(`/tasks/${task.id}/${name}`, view));
  const classes = [task.done && 'done', isOverdue(task, day) && 'overdue'].filter(Boolean).join(' ');
  return `<li id="task-${task.id}" class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task, day)}
      <a href="${escape(viewUrl('/', view, { edit: task.id }))}#task-${task.id}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, view) {
  return `<li id="task-${task.id}">
      <form class="edit" method="post" action="${escape(viewUrl(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(viewUrl('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, view) {
  // The chosen owner stays in the list even after their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !view.owner)}${owners.map((name) => option(name, name, name === view.owner)).join('')}</select>
    <button>Filter</button>
    ${view.q || view.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  return `<form class="notice" role="status" method="post" action="${escape(viewUrl(`/tasks/${task.id}/restore`, view))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** `q` and `owner` filter the list, `editId` is the task being edited, `deleted` the one that can be restored. */
function renderPage(tasks, { q = '', owner = '', editId = null, deleted = null, day = today() } = {}) {
  const view = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view));
  const rows = shown.map((task) => (task.id === editId ? editRow(task, view) : row(task, view, day))).join('');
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
    body > form, .edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
    .title, .owner { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; }
    .notice { background: #eef3fb; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoNotice(deleted, view) : ''}
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match your filters.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewUrl };
