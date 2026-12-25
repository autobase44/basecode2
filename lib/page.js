const { PRIORITY_LABELS, isOverdue, matchesFilter, owners, sortTasks, summary, today } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const priorityOptions = (selected) => Object.keys(PRIORITY_LABELS).reverse()
  .map((value) => `<option value="${value}"${Number(value) === Number(selected) ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');

function row(task, day) {
  const overdue = isOverdue(task, day);
  const label = escape(task.title);
  return `<li class="${[task.done && 'done', overdue && 'overdue'].filter(Boolean).join(' ')}" data-id="${task.id}" data-title="${label}" data-owner="${escape(task.owner)}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${label}">${task.done ? '✓' : '○'}</button></form>
      <form class="edit" method="post" action="/tasks/${task.id}/edit">
        <input class="title" name="title" value="${label}" aria-label="Title of ${label}" required>
        <input class="owner" name="owner" value="${escape(task.owner)}" placeholder="Owner" aria-label="Owner of ${label}">
        <select class="priority p${task.priority}" name="priority" aria-label="Priority of ${label}">${priorityOptions(task.priority)}</select>
        <input class="due" type="date" name="due" value="${escape(task.due)}" aria-label="Due date of ${label}">
        <button>Save</button>
      </form>
      ${overdue ? '<span class="badge">Overdue</span>' : ''}
      <form method="post" action="/tasks/${task.id}/delete"><button class="delete" aria-label="Delete ${label}">Delete</button></form>
    </li>`;
}

function undoBanner(task) {
  if (!task) return '';
  return `<div class="notice" role="status">Deleted “${escape(task.title)}”.
    <form method="post" action="/tasks/${task.id}/restore"><button>Undo</button></form></div>`;
}

function filterForm(tasks) {
  const ownerOptions = owners(tasks).map((name) => `<option value="${escape(name)}">${escape(name)}</option>`).join('');
  return `<form class="filters" role="search">
    <input type="search" name="q" placeholder="Search tasks" aria-label="Search tasks">
    <select name="owner" aria-label="Filter by owner"><option value="">All owners</option>${ownerOptions}</select>
    <button type="button" class="clear" hidden>Clear</button>
  </form>
  <p data-testid="showing" hidden></p>`;
}

// Filters the rows as people type, with the same rule the server uses, and keeps the
// filter in sessionStorage so it survives the reload after a save, toggle or delete.
const filterScript = () => `<script>
(function () {
  ${matchesFilter.toString()}
  var form = document.querySelector('.filters');
  var search = form.elements.q, owner = form.elements.owner, clear = form.querySelector('.clear');
  var rows = Array.prototype.slice.call(document.querySelectorAll('li[data-id]'));
  var showing = document.querySelector('[data-testid=showing]'), empty = document.querySelector('[data-testid=no-match]');
  var saved = JSON.parse(sessionStorage.getItem('taskFilter') || '{}');
  search.value = saved.q || '';
  owner.value = saved.owner || '';
  if (owner.selectedIndex < 0) owner.value = '';
  function apply() {
    var view = { q: search.value, owner: owner.value };
    sessionStorage.setItem('taskFilter', JSON.stringify(view));
    var shown = 0;
    rows.forEach(function (li) {
      var match = matchesFilter({ title: li.dataset.title, owner: li.dataset.owner }, view);
      li.hidden = !match;
      if (match) shown++;
    });
    var active = Boolean(view.q.trim() || view.owner);
    showing.hidden = clear.hidden = !active;
    showing.textContent = 'Showing ' + shown + ' of ' + rows.length + ' tasks';
    empty.hidden = !(active && !shown);
  }
  search.addEventListener('input', apply);
  owner.addEventListener('change', apply);
  form.addEventListener('submit', function (event) { event.preventDefault(); apply(); });
  clear.addEventListener('click', function () { search.value = ''; owner.value = ''; apply(); });
  apply();
})();
</script>`;

/**
 * @param tasks every task in the store
 * @param options.deleted a just-deleted task to offer undo for
 */
function renderPage(tasks, { deleted = null, day = today() } = {}) {
  const counts = summary(tasks, day);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 8px; border-left: 4px solid transparent; }
    li[hidden] { display: none; }
    li form { margin: 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .edit input, .edit select { font: inherit; border: 1px solid transparent; background: transparent; padding: 2px 4px; }
    .edit input:hover, .edit input:focus, .edit select:hover, .edit select:focus { border-color: #bbb; background: #fff; }
    .edit .title { min-width: 14em; }
    .edit .owner { width: 7em; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    li.overdue { border-left-color: #c62828; background: #fdecea; }
    .overdue .due { color: #c62828; font-weight: 600; }
    .badge { background: #c62828; color: #fff; border-radius: 4px; padding: 1px 6px; font-size: 0.8em; font-weight: 600; }
    .delete { color: #a00; }
    .notice { display: flex; gap: 8px; align-items: center; background: #fff8e1; border: 1px solid #f0d58c; padding: 6px 10px; margin: 12px 0; }
    .notice form { margin: 0; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 16px 0 0; }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open${counts.overdue ? `, ${counts.overdue} overdue` : ''}</p>
  ${undoBanner(deleted)}
  <form method="post" action="/tasks">
    <input name="title" placeholder="New task" aria-label="New task" required>
    <input name="owner" placeholder="Owner" aria-label="New task owner">
    <select name="priority" aria-label="New task priority">${priorityOptions(3)}</select>
    <input type="date" name="due" aria-label="New task due date">
    <button>Add</button>
  </form>
  ${filterForm(tasks)}
  <ul>${sortTasks(tasks).map((task) => row(task, day)).join('')}</ul>
  <p data-testid="no-match" hidden>No tasks match.</p>
  ${filterScript()}
</body>
</html>`;
}

module.exports = { renderPage };
