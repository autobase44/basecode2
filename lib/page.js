const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** `path` with the current search and owner filter, plus any `extra` parameters. */
function link(path, { q, owner } = {}, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const formatDate = (date) => new Date(`${date}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

/** The inputs shared by the add form and the edit form. */
function fields({ title = '', owner = '', priority = 3, due = '' } = {}, focus = false) {
  const priorities = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === priority)).join('');
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" pattern=".*\\S.*" title="A task needs a title" required${focus ? ' autofocus' : ''}>
    <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
    <select name="priority" aria-label="Priority">${priorities}</select>
    <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function dueDate(task) {
  if (!task.due) return '';
  const label = isOverdue(task) ? '<strong>Overdue</strong>, was due' : 'Due';
  return `<span class="due">${label} <time datetime="${task.due}">${formatDate(task.due)}</time></span>`;
}

function row(task, view) {
  const action = (name) => escape(link(`/tasks/${task.id}/${name}`, view));
  const title = escape(task.title);
  if (String(task.id) === view.edit) {
    return `<li class="editing">
      <form method="post" action="${action('edit')}" aria-label="Edit ${title}">
        ${fields(task, true)}
        <button>Save</button>
        <a href="${escape(link('/', view))}">Cancel</a>
      </form>
    </li>`;
  }
  const state = [task.done && 'done', isOverdue(task) && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${state}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueDate(task)}
      <span class="actions">
        <a href="${escape(link('/', view, { edit: task.id }))}" aria-label="Edit ${title}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${title}">Delete</button></form>
      </span>
    </li>`;
}

function filters(tasks, view) {
  const owners = [...new Set([...tasks.map((task) => task.owner), view.owner])].filter(Boolean).sort();
  const options = owners.map((owner) => option(owner, owner, owner === view.owner)).join('');
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(view.q || '')}">
    <select name="owner" aria-label="Filter by owner" onchange="this.form.submit()"><option value="">All owners</option>${options}</select>
    <button>Search</button>
    ${view.q || view.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undo(task, view) {
  if (!task) return '';
  return `<form class="notice" role="status" method="post" action="${escape(link(`/tasks/${task.id}/restore`, view))}">
    Deleted "${escape(task.title)}". <button>Undo</button>
  </form>`;
}

/** `view` is what the visitor is looking at: `q` and `owner` filter, `edit` is a task id, `deleted` a task to offer undo for. */
function renderPage(tasks, view = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view));
  const empty = tasks.length ? 'No tasks match.' : 'No tasks yet.';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; }
    .actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
    .notice { padding: 8px 12px; background: #eef3fb; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="${escape(link('/tasks', view))}">
    ${fields()}
    <button>Add</button>
  </form>
  ${filters(tasks, view)}
  ${undo(view.deleted, view)}
  ${shown.length ? `<ul>${shown.map((task) => row(task, view)).join('')}</ul>` : `<p>${empty}</p>`}
</body>
</html>`;
}

module.exports = { link, renderPage };
