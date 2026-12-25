const { PRIORITY_LABELS, filterTasks, isOverdue, localToday, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const STYLES = `
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 12px; }
    li form, .notice form { margin: 0; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .badge { background: #b3261e; color: #fff; border-radius: 4px; padding: 2px 6px; font-size: 0.8em; font-weight: 600; }
    .notice { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; background: #eee; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  `;

/** The query string for the given page state, leaving out what is empty. */
function viewQuery(params) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query && `?${query}`;
}

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === selected ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function dueLabel(task, overdue) {
  if (!task.due) return '';
  const date = new Date(`${task.due}T00:00:00Z`)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `<span class="due">Due <time datetime="${task.due}">${date}</time></span>${overdue ? '<span class="badge">Overdue</span>' : ''}`;
}

function row(task, view, today) {
  const overdue = isOverdue(task, today);
  const query = escape(viewQuery(view));
  const title = escape(task.title);
  return `<li data-task="${task.id}" class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="/tasks/${task.id}/toggle${query}"><button aria-label="Toggle ${title}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${title}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${dueLabel(task, overdue)}
      <a href="/${escape(viewQuery({ ...view, edit: task.id }))}" aria-label="Edit ${title}">Edit</a>
      <form method="post" action="/tasks/${task.id}/delete${query}"><button aria-label="Delete ${title}">Delete</button></form>
    </li>`;
}

function editRow(task, view) {
  const query = escape(viewQuery(view));
  return `<li data-task="${task.id}">
      <form method="post" action="/tasks/${task.id}/edit${query}">
        <input name="title" aria-label="Title" value="${escape(task.title)}" required autofocus>
        <input name="owner" aria-label="Owner" placeholder="Owner" value="${escape(task.owner)}">
        <select name="priority" aria-label="Priority">${priorityOptions(task.priority)}</select>
        <input name="due" type="date" aria-label="Due date" value="${task.due}">
        <button>Save</button>
        <a href="/${query}">Cancel</a>
      </form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // Keep the chosen owner listed even when their last task is gone, so the active filter stays visible.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort();
  return `<form method="get" action="/" role="search">
    <input name="q" type="search" aria-label="Search tasks" placeholder="Search tasks" value="${escape(q)}">
    <select name="owner" aria-label="Filter by owner">
      <option value="">All owners</option>
      ${owners.map((name) => `<option value="${escape(name)}"${name === owner ? ' selected' : ''}>${escape(name)}</option>`).join('')}
    </select>
    <button>Search</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, view) {
  if (!task) return '';
  return `<div class="notice" role="status">
    <span>Deleted “${escape(task.title)}”.</span>
    <form method="post" action="/tasks/${task.id}/restore${escape(viewQuery(view))}"><button>Undo</button></form>
  </div>`;
}

function renderPage(tasks, { q = '', owner = '', editId = 0, deleted = null, today = localToday() } = {}) {
  const view = { q, owner };
  const counts = summary(tasks);
  const rows = sortTasks(filterTasks(tasks, view))
    .map((task) => (task.id === editId ? editRow(task, view) : row(task, view, today)));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>${STYLES}</style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    <input name="title" aria-label="New task" placeholder="New task" required>
    <input name="owner" aria-label="New task owner" placeholder="Owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <input name="due" type="date" aria-label="New task due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks, view)}
  ${undoNotice(deleted, view)}
  ${rows.length ? `<ul>${rows.join('')}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { renderPage, viewQuery };
