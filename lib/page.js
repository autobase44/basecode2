const { formatDate } = require('./dates');
const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function link(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams();
  Object.entries({ q, owner, ...extra }).forEach(([key, value]) => { if (value) params.set(key, value); });
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

function fields({ title = '', owner = '', priority = 3, due = '' } = {}) {
  const priorities = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === priority)).join('');
  return `<input name="title" value="${escape(title)}" placeholder="New task" aria-label="Title" pattern=".*\\S.*" title="Enter a title" required>
      <input name="owner" value="${escape(owner)}" placeholder="Owner" aria-label="Owner">
      <select name="priority" aria-label="Priority">${priorities}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function editRow(task, view) {
  return `<li id="task-${task.id}">
      <form class="edit" method="post" action="${escape(link(`/tasks/${task.id}/edit`, view))}">
      ${fields(task)}
      <button>Save</button>
      <a href="${escape(link('/', view))}">Cancel</a></form>
    </li>`;
}

function row(task, view) {
  const overdue = isOverdue(task);
  const action = (name) => escape(link(`/tasks/${task.id}/${name}`, view));
  const due = task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}${formatDate(task.due)}</span>` : '';
  return `<li id="task-${task.id}" class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(link('/', view, { edit: task.id }))}#task-${task.id}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // The chosen owner stays in the list even after their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search titles" aria-label="Search titles">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  return `<form class="notice" role="status" method="post" action="${escape(link(`/tasks/${task.id}/restore`, view))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** `view` is what this visitor is looking at: the search, the owner filter, the task being edited and the one just deleted. */
function renderPage(tasks, { q = '', owner = '', edit = null, deleted = null } = {}) {
  const counts = summary(tasks);
  const view = { q, owner };
  const shown = sortTasks(filterTasks(tasks, view));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    body > form { margin: 0 0 12px; }
    label { white-space: nowrap; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title, .owner { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .overdue .p5 { color: #b3261e; }
    .notice { background: #eef3fb; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoNotice(deleted, view) : ''}
  <form method="post" action="${escape(link('/tasks', view))}">
    ${fields()}
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  <ul>${shown.map((task) => (task.id === Number(edit) ? editRow(task, view) : row(task, view))).join('')}</ul>
  ${shown.length ? '' : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { link, renderPage };
