const { PRIORITY_LABELS, filterTasks, isOverdue, sortTasks, summary, today } = require('./tasks');
const styles = require('./styles');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The list's address with the given search, owner and page state, leaving out empty values. */
function listUrl(params = {}, path = '/') {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
}

function option(value, label, selected) {
  return `<option value="${escape(value)}"${selected ? ' selected' : ''}>${escape(label)}</option>`;
}

function fields({ title = '', owner = '', priority = 3, due = '' } = {}, editing = false) {
  const priorities = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => option(value, PRIORITY_LABELS[value], Number(value) === priority)).join('');
  return `<input name="title" value="${escape(title)}" placeholder="New task" aria-label="Title" required${editing ? ' autofocus' : ''}>
      <input name="owner" value="${escape(owner)}" placeholder="Owner" aria-label="Owner">
      <select name="priority" aria-label="Priority">${priorities}</select>
      <label>Due <input type="date" name="due" value="${escape(due)}"></label>`;
}

function editRow(task, filter) {
  return `<li class="editing">
      <form method="post" action="${escape(listUrl(filter, `/tasks/${task.id}/edit`))}">
      ${fields(task, true)}
      <button>Save</button>
      <a href="${escape(listUrl(filter))}">Cancel</a>
      </form>
    </li>`;
}

function row(task, filter, day) {
  const overdue = isOverdue(task, day);
  const action = (name) => escape(listUrl(filter, `/tasks/${task.id}/${name}`));
  const due = task.due ? `<span class="due">${overdue ? 'Overdue: ' : 'Due '}<time>${task.due}</time></span>` : '';
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}">
      <form method="post" action="${action('toggle')}"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <span class="title">${escape(task.title)}</span>
      <span class="owner">${escape(task.owner)}</span>
      <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
      ${due}
      <a href="${escape(listUrl({ ...filter, edit: task.id }))}" aria-label="Edit ${escape(task.title)}">Edit</a>
      <form method="post" action="${action('delete')}"><button aria-label="Delete ${escape(task.title)}">Delete</button></form>
    </li>`;
}

function filterForm(tasks, { q, owner }) {
  // Keep the chosen owner listed even when their last task is gone, so the filter stays visible.
  const owners = [...new Set([...tasks.map((task) => task.owner), owner])].filter(Boolean).sort((a, b) => a.localeCompare(b));
  return `<form method="get" action="/" role="search">
    <input type="search" name="q" value="${escape(q)}" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner">${option('', 'All owners', !owner)}${owners.map((name) => option(name, name, name === owner)).join('')}</select>
    <button>Filter</button>
    ${q || owner ? '<a href="/">Clear</a>' : ''}
  </form>`;
}

function undoNotice(task, filter) {
  return `<form class="notice" role="status" method="post" action="${escape(listUrl(filter, `/tasks/${task.id}/restore`))}">
    <span>Deleted “${escape(task.title)}”.</span> <button>Undo</button>
  </form>`;
}

/** `edit` is the id of the task being edited, `deleted` the task that can be brought back. */
function renderPage(tasks, { q = '', owner = '', edit = null, deleted = null, day = today() } = {}) {
  const counts = summary(tasks);
  const filter = { q, owner };
  const shown = sortTasks(filterTasks(tasks, filter));
  const rows = shown.map((task) => (task.id === Number(edit) ? editRow(task, filter) : row(task, filter, day))).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>${styles}</style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form method="post" action="/tasks">
    ${fields()}
    <button>Add</button>
  </form>
  ${filterForm(tasks, filter)}
  ${deleted ? undoNotice(deleted, filter) : ''}
  ${shown.length ? `<ul>${rows}</ul>` : `<p>${tasks.length ? 'No tasks match.' : 'No tasks yet.'}</p>`}
</body>
</html>`;
}

module.exports = { listUrl, renderPage };
