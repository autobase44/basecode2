const {
  PRIORITY_LABELS, SORT_LABELS, filterTasks, isOverdue, ownerSummary, sortTasks, summary, today,
} = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The query string that keeps the current search and owner filter, plus any extra values. */
function queryString({ q = '', owner = '' } = {}, extra = {}) {
  const query = new URLSearchParams(Object.entries({ q, owner, ...extra }).filter(([, value]) => value)).toString();
  return query && `?${query}`;
}

function fields({ title = '', owner = '', priority = 3, due = '' }) {
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${Number(value) === Number(priority) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  return `<input name="title" aria-label="Title" placeholder="New task" value="${escape(title)}" required>
      <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(owner)}">
      <select name="priority" aria-label="Priority">${options}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function editRow(task, query) {
  return `<li class="editing">
      <form class="controls" method="post" action="/tasks/${task.id}/edit${query}" aria-label="Edit task">
      ${fields(task)}
      <button>Save</button> <a class="button" href="/${query}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const query = escape(queryString(filter));
  const overdue = isOverdue(task, day);
  const name = escape(task.title);
  const due = task.due && `<span class="due">${overdue ? '<strong>Overdue</strong> ' : ''}Due <time datetime="${task.due}">${task.due}</time></span>`;
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="/tasks/${task.id}/toggle${query}"><button class="toggle" aria-label="Toggle ${name}">${task.done ? '✓' : '○'}</button></form>
      <div class="details">
        <span class="title">${name}</span>
        ${task.owner && `<span class="owner">${escape(task.owner)}</span>`}
        <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        ${due}
      </div>
      <span class="actions">
        <a class="button" href="/${escape(queryString(filter, { edit: task.id }))}" aria-label="Edit ${name}">Edit</a>
        <form method="post" action="/tasks/${task.id}/delete${query}"><button aria-label="Delete ${name}">Delete</button></form>
      </span>
    </li>`;
}

function filterForm(tasks, filter, sort) {
  // The chosen owner stays listed even when their last task is gone, so the active filter is always visible.
  const owners = [...new Set([...tasks.map((task) => task.owner), filter.owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const options = owners.map((owner) => `<option value="${escape(owner)}"${owner === filter.owner ? ' selected' : ''}>${escape(owner)}</option>`).join('');
  const sorts = Object.entries(SORT_LABELS)
    .map(([value, label]) => `<option value="${value}"${value === sort ? ' selected' : ''}>${label}</option>`).join('');
  return `<form class="controls" method="get" action="/" role="search">
    <input type="search" name="q" aria-label="Search tasks" placeholder="Search tasks" value="${escape(filter.q)}">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${options}</select>
    <label>Sort by <select name="sort">${sorts}</select></label>
    <button>Apply</button>
    ${filter.q || filter.owner ? '<a class="button" href="/">Clear</a>' : ''}
  </form>`;
}

function ownerTable(tasks, day) {
  const rows = ownerSummary(tasks, day).map(({ owner, open, done, overdue }) => `<tr><th scope="row">${escape(owner) || 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="late"' : ''}>${overdue}</td></tr>`).join('');
  return rows && `<table aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/**
 * view: `q` and `owner` filter the list, `sort` orders it, `editId` opens a row for editing, `deleted` is the task to offer
 * an undo for, and `error` with `draft` shows a rejected form again with what was typed.
 */
function renderPage(tasks, {
  q = '', owner = '', sort = 'priority', editId = 0, deleted = null, error = '', draft = null, day = today(),
} = {}) {
  const filter = { q, owner };
  const query = escape(queryString(filter));
  const counts = summary(tasks);
  const editing = tasks.find((task) => task.id === Number(editId));
  const matches = filterTasks(tasks, filter);
  const shown = sortTasks(editing && !matches.includes(editing) ? [...matches, editing] : matches, sort);
  const rows = shown.map((task) => (task === editing ? editRow({ ...task, ...draft }, query) : row(task, filter, day))).join('');
  const empty = q || owner ? 'No tasks match this search.' : 'No tasks yet.';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    :root { --control: 36px; }
    body { font-family: system-ui, sans-serif; line-height: 1.4; max-width: 960px; margin: 40px; color: #222; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0 0 24px; }
    form { margin: 0; }
    input, select, button, .button { font: inherit; box-sizing: border-box; min-width: 0; max-width: 100%; min-height: var(--control); padding: 4px 10px; border: 1px solid #767676; border-radius: 6px; background: #fff; color: inherit; }
    button, .button { display: inline-flex; align-items: center; justify-content: center; min-width: var(--control); padding: 4px 14px; background: #f2f2f2; text-decoration: none; cursor: pointer; }
    button:hover, .button:hover { background: #e4e4e4; }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 24px; }
    .controls label { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 12px 16px; padding: 12px; border-left: 4px solid transparent; border-bottom: 1px solid #e2e2e2; }
    .editing .controls { flex: 1; margin: 0; }
    .editing .controls > input { flex: 1 1 120px; }
    .toggle { width: var(--control); padding: 0; }
    .details { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .title { overflow-wrap: anywhere; min-width: 0; }
    .owner { overflow-wrap: anywhere; }
    .actions { display: flex; align-items: center; gap: 12px; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due, .error, .late { color: #b3261e; }
    table { border-collapse: collapse; font-size: 0.875rem; margin: 0 0 24px; }
    th, td { padding: 4px 24px 4px 0; text-align: right; }
    th:first-child { text-align: left; overflow-wrap: anywhere; }
    thead th { font-weight: normal; color: #595959; }
    .late { font-weight: bold; }
    .notice { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 24px; overflow-wrap: anywhere; }
    /* 44px is a comfortable size to tap. */
    @media (max-width: 700px), (pointer: coarse) { :root { --control: 44px; } }
    @media (max-width: 700px) {
      body { margin: 20px 16px; }
      .controls > * { flex: 1 1 120px; }
      .controls > input:first-child, .controls label { flex-basis: 100%; }
      .controls label > * { flex: 1; }
      li { flex-wrap: wrap; padding: 16px 12px; }
      .details { flex-basis: calc(100% - var(--control) - 16px); }
      .title { flex-basis: 100%; }
      .actions { margin-left: calc(var(--control) + 16px); }
      th, td { padding-right: 16px; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  ${error ? `<p class="error" role="alert">${escape(error)}</p>` : ''}
  ${deleted ? `<div class="notice" role="status">Deleted "${escape(deleted.title)}". <form method="post" action="/tasks/${deleted.id}/restore${query}"><button>Undo</button></form></div>` : ''}
  <form class="controls" method="post" action="/tasks" aria-label="Add task">
    ${fields(editing ? {} : draft || {})}
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter, sort)}
  ${ownerTable(matches, day)}
  ${rows ? `<ul>${rows}</ul>` : `<p data-testid="empty">${empty}</p>`}
</body>
</html>`;
}

module.exports = { queryString, renderPage };
