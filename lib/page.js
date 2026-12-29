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
        <button>Save</button> <a class="button" href="${escape(pageUrl(filter))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(pageUrl(filter, {}, `/tasks/${task.id}/${name}`));
  const due = task.due ? `${overdue ? 'Overdue: ' : 'Due '}<time datetime="${task.due}">${task.due}</time>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button class="toggle" aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      <span class="due">${due}</span>
      <span class="actions">
        <a class="button" href="${escape(pageUrl(filter, { edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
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
    ${filter.q || filter.owner ? '<a class="button" href="/">Clear</a>' : ''}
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
    *, ::before, ::after { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 960px; margin: 40px auto; padding: 0 24px; color: #222; }
    h1 { margin: 0 0 8px; }
    input, select, button, .button { min-height: 36px; margin: 0; padding: 6px 12px; font: inherit; font-size: 15px; color: inherit; background: #fff; border: 1px solid #8a8a8a; border-radius: 6px; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; background: #f3f3f3; text-decoration: none; cursor: pointer; }
    button:hover, .button:hover { background: #e6e6e6; }
    label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    body > form, .editing form { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    body > form { margin: 24px 0; }
    .editing form { width: 100%; }
    [name="title"] { flex: 1 1 200px; min-width: 0; }
    input[name="owner"] { width: 150px; }
    ul { list-style: none; margin: 24px 0; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px; border-left: 4px solid transparent; border-bottom: 1px solid #e3e3e3; }
    li form { margin: 0; }
    .toggle { width: 36px; padding: 0; }
    .title { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
    .owner { width: 110px; overflow-wrap: anywhere; }
    .priority { width: 70px; }
    .due { width: 210px; }
    time { white-space: nowrap; }
    .actions { display: flex; align-items: center; gap: 8px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    table { border-collapse: collapse; margin: 24px 0; font-size: 15px; }
    th, td { padding: 8px 16px; text-align: right; border-bottom: 1px solid #e3e3e3; }
    th:first-child { text-align: left; overflow-wrap: anywhere; }
    tbody th { font-weight: normal; }
    .late { color: #b3261e; font-weight: 600; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice, .error { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 16px 0; padding: 12px 16px; background: #eef3fb; border-radius: 6px; overflow-wrap: anywhere; }
    .notice form { margin: 0; }
    .error { background: #fdecea; color: #b3261e; }
    /* Touch screens and narrow windows: 44px targets, and 16px text so that phones do not zoom into fields. */
    @media (max-width: 700px), (pointer: coarse) {
      input, select, button, .button { min-height: 44px; font-size: 16px; }
      .toggle { width: 44px; }
      .actions { gap: 12px; }
    }
    @media (max-width: 700px) {
      body { margin: 24px auto; padding: 0 16px; }
      body > form > *, .editing form > * { flex: 1 1 100%; min-width: 0; }
      body > form, .editing form { > input[name="owner"], > [name="priority"], > button, > .button { flex-basis: 40%; } }
      label > * { flex: 1; min-width: 0; }
      .title { flex-basis: calc(100% - 60px); }
      .owner, .priority, .due { width: auto; }
      .owner:empty, .due:empty { display: none; }
      .actions { margin-left: auto; }
      table { width: 100%; }
      th, td { padding: 8px; }
    }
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
