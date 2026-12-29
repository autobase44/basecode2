const { PRIORITY_LABELS, SORTS, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** A link that keeps the search and owner filter; `extra` adds parameters such as `edit`. */
function pageUrl({ q, owner }, extra = {}, path = '/') {
  const params = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

const option = (value, label, selected) => `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`;

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => option(value, PRIORITY_LABELS[value], String(selected))).join('');

/** The fields shared by the add and the edit form. */
const fields = ({ title = '', owner = '', priority = 3, due = '' } = {}) => `
      <input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" required>
      <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
      <select name="priority" aria-label="Priority">${priorityOptions(priority)}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(pageUrl(filter, {}, `/tasks/${task.id}/edit`))}">${fields(task)}
        <button>Save</button> <a href="${escape(pageUrl(filter))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(pageUrl(filter, {}, `/tasks/${task.id}/${name}`));
  const due = task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <span class="actions">
        <a href="${escape(pageUrl(filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
        <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
      </span>
    </li>`;
}

function filterForm(tasks, filter, sort) {
  const owners = [...new Set([...tasks.map((task) => task.owner), filter.owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(filter.q)}">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', filter.owner)}${owners.map((owner) => option(owner, owner, filter.owner)).join('')}</select>
    <label>Sort by <select name="sort">${Object.keys(SORTS).map((name) => option(name, SORTS[name].label, sort)).join('')}</select></label>
    <button>Apply</button>
    ${filter.q || filter.owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function ownerTable(tasks, day) {
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(owner || 'No owner')}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`);
  return `<table data-testid="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`;
}

function renderPage(tasks, { filter = { q: '', owner: '' }, sort = 'priority', editId, deleted, error, day = today() } = {}) {
  const counts = summary(tasks);
  const shown = sortTasks(filterTasks(tasks, filter), sort);
  const filtered = Boolean(filter.q || filter.owner);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    body > form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 16px 0; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .actions { display: flex; align-items: center; gap: 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    table { border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    th, td { padding: 4px 12px; text-align: right; border-bottom: 1px solid #ddd; }
    th:first-child { text-align: left; overflow-wrap: anywhere; }
    tbody th { font-weight: normal; }
    .late { color: #b3261e; font-weight: 600; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice, .error { display: flex; align-items: center; gap: 12px; padding: 8px 12px; background: #eef3fb; }
    .notice form { margin: 0; }
    .error { background: #fdecea; color: #b3261e; }
    @media (max-width: 600px) { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted “${escape(deleted.title)}” <form method="post" action="${escape(pageUrl(filter, {}, `/tasks/${deleted.id}/restore`))}"><button>Undo</button></form></div>` : ''}
  <form method="post" action="${escape(pageUrl(filter, {}, '/tasks'))}">${fields()}
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter, sort)}
  ${filtered ? `<p data-testid="shown">Showing ${shown.length} of ${counts.total} tasks</p>` : ''}
  ${shown.length ? ownerTable(shown, day) : `<p>${filtered ? 'No tasks match.' : 'No tasks yet.'}</p>`}
  <ul>${shown.map((task) => (task.id === editId ? editRow(task, filter) : row(task, filter, day))).join('')}</ul>
</body>
</html>`;
}

module.exports = { pageUrl, renderPage };
