const { PRIORITY_LABELS, SORTS, filterTasks, formatDate, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A path that carries the view (search, owner, task being edited or just deleted), leaving out empty values. */
function pageUrl(view = {}, path = '/') {
  const query = new URLSearchParams(Object.entries(view).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

function priorityOptions(selected) {
  return Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
}

function editRow(task, filters) {
  return `<li class="editing">
      <form method="post" action="${escape(pageUrl(filters, `/tasks/${task.id}/edit`))}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <label>Due <input type="date" name="due" value="${escape(task.due)}"></label>
        <div class="actions">
          <button>Save</button>
          <a class="button" href="${escape(pageUrl(filters))}">Cancel</a>
        </div>
      </form>
    </li>`;
}

function row(task, filters, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(pageUrl(filters, `/tasks/${task.id}/${name}`));
  const due = task.due
    ? `<span class="due">${overdue ? '<strong>Overdue</strong> ' : ''}Due <time datetime="${task.due}">${formatDate(task.due)}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="text">
        <span class="title">${escape(task.title)}</span>
        <div class="meta">
          ${task.owner ? `<span class="owner">${escape(task.owner)}</span>` : ''}
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
          ${due}
        </div>
      </div>
      <div class="actions">
        <a class="button" href="${escape(pageUrl({ ...filters, edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </div>
    </li>`;
}

function ownerTable(tasks, day) {
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr>
      <th scope="row">${escape(owner) || 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td>
    </tr>`);
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

/** `edit` is the id of the task being edited, `deleted` the task that was just deleted. */
function renderPage(tasks, { q = '', owner = '', sort = 'priority', edit = 0, deleted = null } = {}, day = today()) {
  const counts = summary(tasks);
  const filters = { q, owner };
  const filtering = Boolean(q.trim() || owner);
  const shown = sortTasks(filterTasks(tasks, filters), sort);
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const ownerOptions = owners
    .map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('');
  const sortLinks = Object.entries(SORTS).map(([name, { label }]) =>
    `<a class="button" href="${escape(pageUrl({ ...filters, sort: name }))}"${name === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; color: #222; max-width: 880px; margin: 0 auto; padding: 40px 24px; }
    h1 { margin: 0 0 4px; }
    input, select, button, .button { min-height: 44px; min-width: 44px; padding: 8px 12px; font: inherit; color: inherit; background: #fff; border: 1px solid #8a8f98; border-radius: 6px; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; background: #f1f3f5; text-decoration: none; cursor: pointer; }
    button:hover, .button:hover { background: #e2e5e9; }
    form { margin: 0; }
    label { display: flex; align-items: center; gap: 8px; }
    label input { flex: 1; min-width: 0; }
    .add, .filter, .editing form, .undo, .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .add, .filter, .undo, .owners, .sort { margin-top: 20px; }
    .add [name=title], .filter [name=q], .editing [name=title] { flex: 1 1 200px; min-width: 0; }
    .add [name=owner], .editing [name=owner] { flex: 0 1 150px; min-width: 0; }
    .filter select { max-width: 100%; }
    .undo { background: #fff4d6; padding: 12px 16px; border-radius: 6px; overflow-wrap: anywhere; }
    .owners { border-collapse: collapse; }
    .owners th, .owners td { padding: 8px 0 8px 24px; text-align: right; border-bottom: 1px solid #ddd; }
    .owners th:first-child { padding-left: 0; text-align: left; overflow-wrap: anywhere; }
    .owners tbody th { font-weight: normal; }
    .owners .late { color: #b3261e; font-weight: bold; }
    .sort { gap: 8px; }
    .sort .button[aria-current] { background: #222; border-color: #222; color: #fff; }
    ul { list-style: none; margin: 20px 0 0; padding: 0; border-top: 1px solid #ddd; }
    li { display: flex; align-items: center; gap: 12px; padding: 12px; border-bottom: 1px solid #ddd; border-left: 4px solid transparent; }
    .text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .title { display: block; }
    .done .title { text-decoration: line-through; }
    .meta { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 2px; font-size: 0.9em; color: #555; }
    .meta .p5 { color: #c00; }
    .actions { display: flex; gap: 8px; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #8c1d18; }
    .overdue strong { background: #b3261e; color: #fff; border-radius: 4px; padding: 1px 6px; }
    .editing { background: #f1f3f5; }
    .editing form { flex: 1; min-width: 0; }
    .editing button, .editing .button { background: #fff; }
    @media (max-width: 600px) {
      body { padding: 24px 16px; }
      .add [name=title], .filter [name=q], .editing [name=title], .add label, .editing label { flex: 1 1 100%; }
      .add [name=owner], .editing [name=owner], .add select, .editing select, .filter select { flex: 1 1 120px; min-width: 0; }
      .add button, .editing .button, .editing button { flex: 1; }
      li { flex-wrap: wrap; }
      .text { flex-basis: calc(100% - 56px); }
      .actions { flex: 1; padding-left: 56px; }
      .editing .actions { flex-basis: 100%; padding-left: 0; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${deleted ? `<div class="undo" role="status">Deleted “${escape(deleted.title)}”
    <form method="post" action="${escape(pageUrl(filters, `/tasks/${deleted.id}/restore`))}"><button>Undo</button></form>
  </div>` : ''}
  <form class="add" method="post" action="/tasks">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="Owner">
    <select name="priority" aria-label="Priority">${priorityOptions(3)}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  <form class="filter" method="get" action="/" role="search">
    <input type="search" name="q" placeholder="Search titles" aria-label="Search titles" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button>Filter</button>
    ${filtering ? `<a class="button" href="/">Clear</a> <span data-testid="matches">Showing ${shown.length} of ${tasks.length}</span>` : ''}
  </form>
  ${shown.length ? ownerTable(shown, day) : ''}
  <nav class="sort" aria-label="Sort tasks">Sort by ${sortLinks}</nav>
  ${shown.length
    ? `<ul>${shown.map((task) => (task.id === edit ? editRow(task, filters) : row(task, filters, day))).join('')}</ul>`
    : `<p>${filtering ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { pageUrl, renderPage };
