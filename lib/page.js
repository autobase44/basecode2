const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, todayString } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The address of the list with the current search and filter kept, plus any extra parameters. */
function viewUrl(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

function row(task, view, today) {
  const overdue = isOverdue(task, today);
  const action = (name) => escape(viewUrl(`/tasks/${task.id}/${name}`, view));
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : ''}
      <a href="${escape(viewUrl('/', view, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing">
      <form method="post" action="${escape(viewUrl(`/tasks/${task.id}/edit`, view))}" aria-label="Edit ${escape(task.title)}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(viewUrl('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, view) {
  // The chosen owner stays listed even when their last task is gone, so the box always shows the active filter.
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search titles" value="${escape(view.q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'Everyone', !view.owner)}${owners.map((owner) => option(owner, owner, owner === view.owner)).join('')}</select>
    <button>Filter</button>
    ${view.q || view.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  return `<form class="notice" role="status" method="post" action="${escape(viewUrl(`/tasks/${task.id}/restore`, view))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** `edit` is the id of the task being edited, `deleted` the task that can still be brought back. */
function renderPage(tasks, { q = '', owner = '', edit = null, deleted = null } = {}, today = todayString()) {
  const view = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view));
  const rows = shown.map((task) => (task.id === Number(edit) ? editRow(task, view) : row(task, view, today)));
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
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice { background: #eef2f7; padding: 8px 12px; }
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
  ${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewUrl };
