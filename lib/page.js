const { isOverdue, todayISO } = require('./due');
const { STYLES } = require('./styles');
const { PRIORITY_LABELS, filterTasks, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** `path` with the non-empty params as its query, so links and forms keep the current filter. */
function withQuery(path, params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (current) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === current)).join('');

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(withQuery(`/tasks/${task.id}/edit`, filter))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${escape(task.due)}"></label>
        <button>Save</button>
        <a href="${escape(withQuery('/', filter))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, today) {
  const overdue = isOverdue(task, today);
  const title = escape(task.title);
  const action = (name) => escape(withQuery(`/tasks/${task.id}/${name}`, filter));
  const due = task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(withQuery('/', { ...filter, edit: task.id }))}" aria-label="Edit ${title}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // The chosen owner stays listed even after their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Search</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

/**
 * `edit` is the id of the task shown as a form, `deleted` a task just deleted
 * that can be undone, `error` a message about input that was refused.
 */
function renderPage(tasks, { q = '', owner = '', edit = '', deleted = null, error = '', today = todayISO() } = {}) {
  const counts = summary(tasks);
  const filter = { q, owner };
  const shown = sortTasks(filterTasks(tasks, filter));
  const rows = shown.map((task) => (task.id === Number(edit) ? editRow(task, filter) : row(task, filter, today)));
  const undo = deleted && `<div class="notice" role="status">Deleted “${escape(deleted.title)}”
    <form method="post" action="${escape(withQuery(`/tasks/${deleted.id}/restore`, filter))}"><button>Undo</button></form></div>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>${STYLES}</style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${undo || ''}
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

module.exports = { renderPage, withQuery };
