const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, filterTasks, formatDate, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the current search and owner filter. */
function pageUrl(path, filter, extra = {}) {
  const params = Object.entries({ ...filter, ...extra }).filter(([, value]) => value);
  return params.length ? `${path}?${new URLSearchParams(params)}` : path;
}

function priorityOptions(selected) {
  return Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
}

function fields(task) {
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(task.title)}" pattern=".*\\S.*" title="A task needs a title" required${task.id ? ' autofocus' : ''}>
    <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
    <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
    <label>Due <input type="date" name="due" value="${escape(task.due)}"></label>`;
}

function editRow(task, filter) {
  return `<li class="editing">
      <form class="fields" method="post" action="${escape(pageUrl(`/tasks/${task.id}/edit`, filter))}">
    ${fields(task)}
    <span class="actions"><button>Save</button> <a class="button" href="${escape(pageUrl('/', filter))}">Cancel</a></span>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const classes = [task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ');
  const action = (name) => escape(pageUrl(`/tasks/${task.id}/${name}`, filter));
  return `<li class="${classes}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="info">
      <span class="title">${escape(task.title)}</span>
      ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${task.due ? `<span class="due">${overdue ? '<strong>Overdue</strong> ' : ''}Due <time datetime="${task.due}">${formatDate(task.due)}</time></span>` : ''}
      </span>
      <span class="actions">
        <a class="button" href="${escape(pageUrl('/', filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function filterForm(tasks, shown, filter) {
  // The chosen owner stays in the list even after their last task is gone.
  const owners = [...new Set([...tasks.map((task) => task.owner), filter.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((owner) => `<option value="${escape(owner)}"${owner === filter.owner ? ' selected' : ''}>${escape(owner)}</option>`).join('');
  const active = filter.q || filter.owner;
  return `<form class="fields" method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(filter.q)}">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <button>Filter</button>
    ${active ? `<span data-testid="shown">Showing ${shown} of ${tasks.length}</span> <a class="button" href="/">Clear</a>` : ''}
  </form>`;
}

function sortLinks(sort, filter) {
  const links = Object.entries(SORTS).map(([name, { label }]) =>
    `<a href="${escape(pageUrl('/', filter, { sort: name }))}"${name === sort ? ' aria-current="true"' : ''}>${label}</a>`);
  return `<nav class="sort" aria-label="Sort tasks">Sort by ${links.join(' ')}</nav>`;
}

function ownerTable(tasks, day) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) =>
    `<tr><th scope="row">${escape(owner) || 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function renderPage(tasks, { filter = { q: '', owner: '' }, sort = DEFAULT_SORT, editId = 0, deleted = null, day = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filter), sort);
  const rows = shown.map((task) => (task.id === editId ? editRow(task, filter) : row(task, filter, day))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    /* --tap is the smallest height of anything people press. */
    :root { --tap: 36px; }
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 960px; margin: 0; padding: 40px; color: #222; }
    h1 { margin: 0 0 8px; }
    p { margin: 0 0 24px; }
    form { margin: 0; }
    input, select, button, .button { min-height: var(--tap); padding: 0 12px; border: 1px solid #949494; border-radius: 6px; background: #fff; color: inherit; font: inherit; font-size: 15px; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; min-width: var(--tap); text-decoration: none; white-space: nowrap; cursor: pointer; }
    button:hover, .button:hover { background: #eee; }
    .fields { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; }
    .fields input { min-width: 0; }
    .fields [name="title"], .fields [name="q"] { flex: 1 1 160px; }
    .fields [name="owner"] { flex: 0 1 150px; min-width: 0; }
    .fields label { display: flex; align-items: center; gap: 8px; }
    .notice { display: flex; align-items: center; gap: 16px; width: fit-content; margin-bottom: 16px; padding: 8px 8px 8px 16px; border-radius: 6px; background: #f3f3f3; }
    .notice span { overflow-wrap: anywhere; }
    .owners { border-collapse: collapse; font-size: 14px; margin: 24px 0; }
    .owners th, .owners td { padding: 6px 0 6px 24px; text-align: right; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners tbody tr { border-top: 1px solid #ddd; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .sort a { display: inline-flex; align-items: center; min-height: var(--tap); padding: 0 8px; }
    .sort [aria-current] { color: inherit; font-weight: bold; text-decoration: none; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-left: 4px solid transparent; border-bottom: 1px solid #e5e5e5; }
    li .fields { flex: 1; margin: 0; }
    .info { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .title, .owner { overflow-wrap: anywhere; }
    .actions { display: flex; align-items: center; gap: 8px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due, .overdue .p5 { color: #b3261e; }
    .editing { background: #f3f3f3; }
    @media (max-width: 700px), (pointer: coarse) {
      :root { --tap: 44px; }
      /* Below 16px, iPhones zoom in when a field gets focus. */
      input, select, button, .button { font-size: 16px; }
    }
    @media (max-width: 700px) {
      body { padding: 24px 16px; }
      .fields [name="title"], .fields [name="q"], .info .title { flex: 1 1 100%; }
      .fields [name="owner"], .fields select, .fields label { flex: 1 1 120px; }
      .fields label input { flex: 1; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-left: 12px; }
      li { flex-wrap: wrap; align-items: flex-start; padding: 12px; }
      li > .info { flex: 1 1 calc(100% - var(--tap) - 12px); padding-top: 10px; }
      li .actions { margin-left: auto; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? `<form class="notice" role="status" method="post" action="${escape(pageUrl(`/tasks/${deleted.id}/restore`, filter))}"><span>Deleted “${escape(deleted.title)}”</span> <button>Undo</button></form>` : ''}
  <form class="fields" method="post" action="${escape(pageUrl('/tasks', filter))}">
    ${fields({ title: '', owner: '', priority: 3, due: '' })}
    <button>Add</button>
  </form>
  ${filterForm(tasks, shown.length, filter)}
  ${ownerTable(shown, day)}
  ${sortLinks(sort, filter)}
  ${shown.length ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { pageUrl, renderPage };
