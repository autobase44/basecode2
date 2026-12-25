const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, toDateString } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The query string for the given values, without the empty ones. */
function query(values) {
  const text = new URLSearchParams(Object.entries(values).filter(([, value]) => value)).toString();
  return text && `?${text}`;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

const postButton = (action, text, label) => `<form method="post" action="${escape(action)}"><button aria-label="${escape(label)}">${text}</button></form>`;

function row(task, { filters, today }) {
  const overdue = isOverdue(task, today);
  const path = (action) => `/tasks/${task.id}/${action}${query(filters)}`;
  const due = task.dueDate
    ? `<span class="due">Due <time datetime="${task.dueDate}">${task.dueDate}</time>${overdue ? ' <strong class="badge">Overdue</strong>' : ''}</span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      ${postButton(path('toggle'), task.done ? '✓' : '○', `Toggle ${task.title}`)}
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(`/${query({ ...filters, edit: task.id })}`)}" aria-label="Edit ${escape(task.title)}">Edit</a>
      ${postButton(path('delete'), 'Delete', `Delete ${task.title}`)}
    </li>`;
}

function editRow(task, { filters }) {
  return `<li class="editing">
      <form method="post" action="${escape(`/tasks/${task.id}/edit${query(filters)}`)}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" pattern=".*\\S.*" title="A task needs a title" required autofocus>
        <input name="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="dueDate" value="${task.dueDate}"></label>
        <button>Save</button>
        <a href="${escape(`/${query(filters)}`)}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // Keep the chosen owner listed even when their last task is gone, so the box shows the filter in use.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search titles" aria-label="Search titles">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function renderPage(tasks, { q = '', owner = '', editId = null, deletedTask = null, today = toDateString() } = {}) {
  const filters = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filters));
  const rows = shown.map((task) => (task.id === editId ? editRow : row)(task, { filters, today })).join('');
  const undo = deletedTask
    ? `<div class="notice" role="status">Deleted “${escape(deletedTask.title)}”. ${postButton(`/tasks/${deletedTask.id}/restore${query(filters)}`, 'Undo', `Undo deleting ${deletedTask.title}`)}</div>` : '';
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
    form[role="search"] { margin-top: 12px; }
    .title, .owner { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fff1f0; border-left-color: #b42318; }
    .badge { background: #b42318; color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 0.8em; }
    .notice { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 16px 0; padding: 8px 12px; background: #eef2f6; }
    .notice form { margin: 0; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${undo}
  <form method="post" action="${escape(`/tasks${query(filters)}`)}">
    <input name="title" placeholder="New task" aria-label="New task" pattern=".*\\S.*" title="A task needs a title" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="dueDate"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filters)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { query, renderPage };
