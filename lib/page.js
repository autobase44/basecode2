const { PRIORITY_LABELS, SORT_LABELS, sortTasks, summary, today, isOverdue, filterTasks } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter, plus any extra parameters. */
function link(path, { q = '', owner = '' } = {}, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === Number(selected))).join('');

function fields({ title = '', owner = '', priority = 3, due = '' } = {}) {
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" required>
      <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
      <select name="priority" aria-label="Priority">${priorityOptions(priority)}</select>
      <input name="due" type="date" aria-label="Due date" value="${escape(due)}">`;
}

function editRow(task, filter) {
  return `<li class="editing" id="task-${task.id}">
      <form method="post" action="${escape(link(`/tasks/${task.id}/edit`, filter))}">
      ${fields(task)}
      <button>Save</button>
      <a href="${escape(link('/', filter))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(link(`/tasks/${task.id}/${name}`, filter));
  const due = task.due
    ? `<span class="due">${overdue ? '<strong>Overdue</strong> ' : ''}Due <time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" id="task-${task.id}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <span class="actions">
        <a href="${escape(link('/', filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

/**
 * The whole page.
 * - filter: { q, owner }
 * - sort: a key of SORT_LABELS
 * - editId: the task to show as a form
 * - deleted: the task that was just deleted, to offer Undo
 * - error, draft: why a form was refused, and what the person had typed in it
 */
function renderPage(tasks, { filter = {}, sort = 'priority', editId = null, deleted = null, error = '', draft, day = today() } = {}) {
  const { q = '', owner = '' } = filter;
  const counts = summary(tasks);
  const filtered = Boolean(q || owner);
  const matches = filterTasks(tasks, filter);
  // Keep the task being edited on screen, whatever the filter.
  const shown = sortTasks(tasks.filter((task) => matches.includes(task) || task.id === Number(editId)), sort);
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const rows = shown.map((task) => (task.id === Number(editId) ? editRow({ ...task, ...draft }, filter) : row(task, filter, day)));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 16px; }
    ul { list-style: none; padding: 0; max-width: 860px; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due, .error { color: #b3261e; }
    .actions { display: flex; align-items: center; gap: 12px; margin-left: auto; }
    .notice { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .notice form { margin: 0; }
    @media (max-width: 600px) { body { margin: 20px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="${escape(link(`/tasks/${deleted.id}/restore`, filter))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(link('/tasks', filter))}" aria-label="Add a task">
    ${fields(editId ? {} : draft)}
    <button>Add</button>
  </form>
  <form method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search tasks" placeholder="Search titles" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <label>Sort by <select name="sort">${Object.entries(SORT_LABELS).map(([value, label]) => option(value, label, value === sort)).join('')}</select></label>
    <button>Apply</button>
    ${filtered ? `<a href="/">Clear</a> <span data-testid="matches">Showing ${matches.length} of ${counts.total}</span>` : ''}
  </form>
  ${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${filtered ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, link };
