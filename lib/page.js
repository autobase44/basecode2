const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the current search and owner filter. */
function withFilter(path, { q = '', owner = '' } = {}, extra = {}) {
  const query = new URLSearchParams();
  Object.entries({ q, owner, ...extra }).forEach(([key, value]) => { if (value) query.set(key, value); });
  return query.size ? `${path}?${query}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(withFilter(`/tasks/${task.id}/${name}`, filter));
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? 'Overdue, due' : 'Due'} <time datetime="${task.due}">${task.due}</time></span>` : ''}
      <a href="${escape(withFilter('/', filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(withFilter(`/tasks/${task.id}/edit`, filter))}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" required autofocus>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${task.due}"></label>
        <button>Save</button>
        <a href="${escape(withFilter('/', filter))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q = '', owner = '' }) {
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoBanner(task, filter) {
  return `<form class="undo" role="status" method="post" action="${escape(withFilter(`/tasks/${task.id}/restore`, filter))}">
    Deleted “${escape(task.title)}”. <button>Undo</button>
  </form>`;
}

/** `editing` is the id of the task to edit in its row, `deleted` the task to offer an undo for. */
function renderPage(tasks, { filter = {}, editing, deleted, day = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filter));
  const rows = shown.map((task) => (task.id === Number(editing) ? editRow(task, filter) : row(task, filter, day))).join('');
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
    body > form { margin: 0 0 12px; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .overdue .p5 { color: #b3261e; }
    .undo { padding: 8px 12px; background: #eee; overflow-wrap: anywhere; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoBanner(deleted, filter) : ''}
  <form method="post" action="${escape(withFilter('/tasks', filter))}">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter)}
  ${rows ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, withFilter };
