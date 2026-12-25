const { PRIORITY_LABELS, sortTasks, summary, filterTasks, isOverdue, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter. */
function viewUrl(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (current) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === current)).join('');

function editRow(task, view) {
  return `<li class="editing">
      <form class="edit" method="post" action="${escape(viewUrl(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input name="due" type="date" aria-label="Due date" value="${escape(task.due)}">
        <button>Save</button>
        <a href="${escape(viewUrl('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, view, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(viewUrl(`/tasks/${task.id}/${name}`, view));
  const due = task.due ? `<span class="due">${overdue ? 'Overdue, due' : 'Due'} <time datetime="${escape(task.due)}">${escape(task.due)}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(viewUrl('/', view, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function filterForm(tasks, view) {
  // The chosen owner stays in the list even when their last task is gone, so the filter never looks off while it is on.
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form class="filters" method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search tasks" placeholder="Search tasks" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !view.owner)}${owners.map((owner) => option(owner, owner, owner === view.owner)).join('')}</select>
    <button>Filter</button>
    ${view.q || view.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  return `<form class="undo" method="post" action="${escape(viewUrl(`/tasks/${task.id}/restore`, view))}" role="status">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** The page. `edit` is the id of the task being edited, `removed` a just-deleted task to offer Undo for. */
function renderPage(tasks, { q = '', owner = '', edit = null, removed = null, day = today() } = {}) {
  const view = { q, owner };
  const counts = summary(tasks);
  const rows = sortTasks(filterTasks(tasks, view))
    .map((task) => (task.id === Number(edit) ? editRow(task, view) : row(task, view, day))).join('');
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
    .edit, .filters, .undo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .filters { margin-top: 16px; }
    .undo { margin: 16px 0; padding: 8px 12px; background: #eef3fb; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    @media (max-width: 600px) { body { margin: 20px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${removed ? undoNotice(removed, view) : ''}
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${priorityOptions(3)}</select>
    <input name="due" type="date" aria-label="Due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewUrl };
