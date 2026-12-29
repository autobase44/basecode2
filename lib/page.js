const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function withFilter(path, { q, owner }, extra = {}) {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${value === String(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function fields({ title = '', owner = '', priority = 3, due = '' }, focus = false) {
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" required${focus ? ' autofocus' : ''}>
      <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
      <select name="priority" aria-label="Priority">${priorityOptions(priority)}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function editRow(task, view) {
  const url = (path) => escape(withFilter(path, view));
  return `<li class="editing">
      <form method="post" action="${url(`/tasks/${task.id}/edit`)}">
      ${fields({ ...task, ...view.draft }, true)}
      <button>Save</button> <a href="${url('/')}">Cancel</a>
      </form>
    </li>`;
}

function row(task, view) {
  const url = (path, extra) => escape(withFilter(path, view, extra));
  const overdue = isOverdue(task, view.day);
  const due = task.due
    ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${task.done ? 'done' : overdue ? 'overdue' : ''}">
      <form method="post" action="${url(`/tasks/${task.id}/toggle`)}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a class="edit" href="${url('/', { edit: task.id })}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${url(`/tasks/${task.id}/delete`)}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // The chosen owner stays listed even when their last task is gone, so the active filter is always visible.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  return `<form class="filter" role="search" action="/">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <button>Filter</button>${q || owner ? ' <a href="/">Clear</a>' : ''}
  </form>`;
}

function ownerTable(tasks, day) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(owner) || 'No owner'}</th>`
    + `<td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function sortLinks(view, deleted) {
  const links = Object.entries(SORTS).map(([name, { label }]) => {
    const url = escape(withFilter('/', view, { sort: name, deleted: deleted && deleted.id }));
    return `<a href="${url}"${name === view.sort ? ' aria-current="true"' : ''}>${label}</a>`;
  });
  return `<nav class="sort" aria-label="Sort tasks">Sort by ${links.join(' ')}</nav>`;
}

/**
 * `view` is what this visitor is looking at: the search `q`, the `owner` filter, the `sort` order, the id of the task in `edit`,
 * the task just `deleted`, and after a rejected form its `error` and the typed values as `draft`.
 */
function renderPage(tasks, view = {}) {
  const { q = '', owner = '', sort = DEFAULT_SORT, edit, deleted, error, draft, day = today() } = view;
  const current = { q, owner, sort, draft, day };
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, { q, owner }), sort);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title, .owner { overflow-wrap: anywhere; }
    select { max-width: 100%; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .filter { margin-top: 16px; }
    .sort { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 16px; }
    .sort [aria-current] { color: inherit; font-weight: 600; text-decoration: none; }
    .owners { margin-top: 16px; border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 2px 16px 2px 0; text-align: right; }
    .owners th:first-child { text-align: left; overflow-wrap: anywhere; }
    .owners thead th, .owners tbody th { font-weight: 400; }
    .owners thead th { color: #595959; }
    .owners .late { color: #b3261e; font-weight: 600; }
    .notice, .error { margin: 16px 0; padding: 8px 12px; background: #eef2f7; }
    .notice form { display: inline; margin-left: 8px; }
    .error { background: #fdecea; color: #b3261e; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}”.
    <form method="post" action="${escape(withFilter(`/tasks/${deleted.id}/restore`, current))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(withFilter('/tasks', current))}">
    ${fields(edit ? {} : { ...draft })}
    <button>Add</button>
  </form>
  ${filterForm(tasks, current)}
  ${ownerTable(shown, day)}
  ${sortLinks(current, deleted)}
  ${q || owner ? `<p data-testid="shown">Showing ${shown.length} of ${tasks.length} tasks</p>` : ''}
  <ul>${shown.map((task) => (task.id === Number(edit) ? editRow : row)(task, current)).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage, withFilter };
