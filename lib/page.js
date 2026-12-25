const { PRIORITY_LABELS, sortTasks, filterTasks, summary, isOverdue, formatDue } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A query string of the parameters that have a value, or '' when none has. */
function query(params) {
  const text = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return text && `?${text}`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

// Every link and form action carries the filter, so it stays on after an action.
function row(task, filter) {
  const overdue = isOverdue(task);
  const title = escape(task.title);
  const action = (name) => escape(`/tasks/${task.id}/${name}${query(filter)}`);
  const due = task.due
    ? `<span class="due"><time datetime="${task.due}">${overdue ? 'Overdue: ' : 'Due '}${formatDue(task.due)}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(`/${query({ ...filter, edit: task.id })}`)}" aria-label="Edit ${title}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(`/tasks/${task.id}/edit${query(filter)}`)}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" required autofocus>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(`/${query(filter)}`)}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, filter) {
  // The chosen owner stays listed even when their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), filter.owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(filter.q)}" placeholder="Search titles" aria-label="Search titles">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !filter.owner)}${owners.map((name) => option(name, name, name === filter.owner)).join('')}</select>
    <button>Filter</button>
    ${filter.q || filter.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/** `editId` is the task shown as a form, `deleted` the task that can be brought back. */
function renderPage(tasks, { q = '', owner = '', editId = 0, deleted = null, error = '' } = {}) {
  const filter = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filter));
  const rows = shown.map((task) => (task.id === editId ? editRow(task, filter) : row(task, filter))).join('');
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
    form { margin: 0 0 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice { margin: 0 0 12px; padding: 8px 12px; background: #eee; }
    .notice form { display: inline; margin-left: 8px; }
    .error { color: #b3261e; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="notice error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”.<form method="post" action="${escape(`/tasks/${deleted.id}/restore${query(filter)}`)}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(`/tasks${query(filter)}`)}">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, query };
