const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const STYLES = `
    body { font-family: system-ui, sans-serif; margin: 40px auto; padding: 0 20px; max-width: 860px; color: #222; }
    form { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 0 0 16px; }
    input, select, button { font: inherit; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 8px; border-left: 4px solid transparent; border-bottom: 1px solid #e5e5e5; }
    li form { margin: 0; }
    .title { flex: 1 1 200px; overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: #c00; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px 12px; background: #eef3fb; }
    .notice form { margin: 0; }
    @media (max-width: 600px) { body { margin: 20px auto; } }`;

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const option = (value, label, selected) => `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === selected)).join('');

const formatDate = (due) => new Date(`${due}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** A path that keeps the current search and owner filter, plus any extra parameters. */
function withFilters(path, { q, owner }, extra = {}) {
  const used = Object.entries({ q, owner, ...extra }).filter(([, value]) => value);
  return used.length ? `${path}?${new URLSearchParams(used)}` : path;
}

function row(task, view, day) {
  const link = (path, extra) => escape(withFilters(path, view, extra));
  const overdue = isOverdue(task, day);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const due = task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${formatDate(task.due)}</time></span>` : '';
  return `<li class="${classes}">
      <form method="post" action="${link(`/tasks/${task.id}/toggle`)}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      ${due}
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      <a href="${link('/', { edit: task.id })}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${link(`/tasks/${task.id}/delete`)}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, view) {
  return `<li class="editing">
      <form method="post" action="${escape(withFilters(`/tasks/${task.id}/edit`, view))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(withFilters('/', view))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  return `<div class="notice" role="status">Deleted “${escape(task.title)}”
    <form method="post" action="${escape(withFilters(`/tasks/${task.id}/restore`, view))}"><button>Undo</button></form>
  </div>`;
}

/** `view` is what the address asks for: search text, owner, the id being edited and the task just deleted. */
function renderPage(tasks, { q = '', owner = '', edit = null, deleted = null } = {}, day = today()) {
  const view = { q, owner };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, view));
  const rows = shown.map((task) => (task.id === Number(edit) ? editRow(task, view) : row(task, view, day))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>${STYLES}
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="Owner" placeholder="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  ${deleted ? undoNotice(deleted, view) : ''}
  ${shown.length ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withFilters };
