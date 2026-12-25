const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function urlFor(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

function dueLabel(task) {
  if (!task.due) return '';
  return isOverdue(task) ? `<span class="due overdue">Overdue: ${task.due}</span>` : `<span class="due">Due ${task.due}</span>`;
}

function row(task, filters) {
  const action = (name) => escape(urlFor(`/tasks/${task.id}/${name}`, filters));
  const title = escape(task.title);
  return `<li class="${task.done ? 'done' : ''}${isOverdue(task) ? 'late' : ''}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task)}
      <a href="${escape(urlFor('/', filters, { edit: task.id }))}" aria-label="Edit ${title}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function editRow(task, filters) {
  return `<li>
      <form method="post" action="${escape(urlFor(`/tasks/${task.id}/edit`, filters))}" aria-label="Edit task">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input name="due" type="date" aria-label="Due date" value="${task.due}">
        <button>Save</button>
        <a href="${escape(urlFor('/', filters))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // The chosen owner stays listed even when their last task is gone, so the filter is never hidden.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, filters) {
  return `<form method="post" action="${escape(urlFor(`/tasks/${task.id}/restore`, filters))}" class="notice">
    <span role="status">Deleted "${escape(task.title)}".</span> <button>Undo</button>
  </form>`;
}

/** `editId` is the task shown as a form; `deleted` is the task just removed, offered for undo. */
function renderPage(tasks, { q = '', owner = '', editId = null, deleted = null } = {}) {
  const filters = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filters));
  const rows = shown.map((task) => (task.id === editId ? editRow : row)(task, filters)).join('');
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
    li { display: flex; flex-wrap: wrap; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .late { background: #fdecea; border-left-color: #b3261e; }
    .overdue { color: #b3261e; font-weight: 600; }
    .notice { background: #f1f1f1; padding: 8px 12px; }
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
    <input name="due" type="date" aria-label="Due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, filters)}
  ${rows ? `<ul>${rows}</ul>` : '<p>No tasks to show.</p>'}
</body>
</html>`;
}

module.exports = { renderPage, urlFor };
