const { PRIORITY_LABELS, currentDate, isOverdue, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that keeps the search and owner filter, so an action returns to the same view. */
function withFilter(path, filter, extra = {}) {
  const params = Object.entries({ ...filter, ...extra }).filter(([, value]) => value);
  return params.length ? `${path}?${new URLSearchParams(params)}` : path;
}

const pageUrl = (filter, extra) => withFilter('/', filter, extra);

function priorityOptions(selected) {
  return Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
}

function row(task, filter, today) {
  const overdue = isOverdue(task, today);
  const title = escape(task.title);
  const action = (name) => escape(withFilter(`/tasks/${task.id}/${name}`, filter));
  const due = task.due ? `<span class="due">${overdue ? '<strong>Overdue</strong> ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(pageUrl(filter, { edit: task.id }))}" aria-label="Edit ${title}">Edit</a>
      <form method="post" action="${action('remove')}"><button aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(withFilter(`/tasks/${task.id}/update`, filter))}">
        <input name="title" value="${escape(task.title)}" aria-label="Title" required autofocus>
        <input name="owner" value="${escape(task.owner)}" aria-label="Owner" placeholder="Owner">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input type="date" name="due" value="${task.due}" aria-label="Due date">
        <button>Save</button>
        <a href="${escape(pageUrl(filter))}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, shown, filter) {
  const owners = [...new Set([...tasks.map((task) => task.owner), filter.owner])].filter(Boolean).sort();
  const options = owners.map((owner) => `<option value="${escape(owner)}"${owner === filter.owner ? ' selected' : ''}>${escape(owner)}</option>`).join('');
  const status = filter.q || filter.owner
    ? `<span data-testid="shown">Showing ${shown.length} of ${tasks.length}</span> <a href="/">Clear</a>` : '';
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(filter.q)}" placeholder="Search titles" aria-label="Search titles">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <button>Filter</button>
    ${status}
  </form>`;
}

function undoNotice(task, filter) {
  return `<form method="post" action="${escape(withFilter(`/tasks/${task.id}/restore`, filter))}" class="notice" role="status">
    <span>Deleted “${escape(task.title)}”.</span> <button>Undo</button>
  </form>`;
}

function renderPage(tasks, { filter = { q: '', owner: '' }, shown = tasks, editId, deleted, today = currentDate() } = {}) {
  const counts = summary(tasks);
  const rows = sortTasks(shown).map((task) => (task.id === editId ? editRow(task, filter) : row(task, filter, today))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due, .overdue .p5 { color: #b3261e; }
    .notice { background: #eee; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? undoNotice(deleted, filter) : ''}
  <form method="post" action="${escape(withFilter('/tasks', filter))}">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${filterForm(tasks, shown, filter)}
  <ul>${rows || '<li>No tasks to show.</li>'}</ul>
</body>
</html>`;
}

module.exports = { pageUrl, renderPage };
