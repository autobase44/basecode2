const { DEFAULT_SORT, PRIORITY_LABELS, SORTS, ownerSummary, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const formatDay = (day) => new Date(`${day}T00:00:00Z`)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(task) {
  return `<li class="${task.done ? 'done' : ''}">
      <form method="post" action="/tasks/${task.id}/toggle"><button aria-label="Toggle ${escape(task.title)}">${task.done ? '✓' : '○'}</button></form>
      <div class="task">
        <span class="title">${escape(task.title)}</span>
        <div class="details">
          <span class="owner">${escape(task.owner)}</span>
          <span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span>${task.due ? `
          <time class="due" datetime="${task.due}">Due ${formatDay(task.due)}</time>` : ''}
        </div>
      </div>
    </li>`;
}

function ownerTable(tasks, today) {
  if (!tasks.length) return '';
  const rows = ownerSummary(tasks, today).map(({ owner, open, done, overdue }) => `
      <tr><th scope="row">${owner ? escape(owner) : 'No owner'}</th><td>${open}</td><td>${done}</td><td${overdue ? ' class="overdue"' : ''}>${overdue}</td></tr>`).join('');
  return `<table class="owners" aria-label="Tasks per owner">
    <thead><tr><th scope="col">Owner</th><th scope="col">Open</th><th scope="col">Done</th><th scope="col">Overdue</th></tr></thead>
    <tbody>${rows}
    </tbody>
  </table>`;
}

const utcToday = () => new Date().toISOString().slice(0, 10);

/** Every count on the page covers exactly the tasks passed in, so pass the ones to show. */
function renderPage(tasks, sort = DEFAULT_SORT, today = utcToday()) {
  const counts = summary(tasks);
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const sorts = Object.entries(SORTS)
    .map(([value, label]) => `<a href="/?sort=${value}"${value === sort ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; line-height: 1.5; }
    h1 { margin: 0 0 8px; line-height: 1.2; }
    p { margin: 0; }
    /* 44px is the smallest comfortable tap target; text under 16px makes phones zoom in. */
    button, input, select { box-sizing: border-box; min-width: 44px; min-height: 44px; margin: 0; font-size: 16px; }
    input, select { padding: 8px 12px; }
    .add { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0 32px; }
    .add label { display: flex; align-items: center; gap: 8px; }
    .add button { padding: 8px 20px; }
    .owners { border-collapse: collapse; font-size: 14px; }
    .owners th, .owners td { padding: 8px 0 8px 24px; text-align: right; }
    .owners th:first-child { padding-left: 0; text-align: left; font-weight: normal; overflow-wrap: anywhere; }
    .owners thead th, .owners thead th:first-child { font-weight: bold; border-bottom: 1px solid #ddd; }
    .owners .overdue { color: #b00020; font-weight: bold; }
    .sort { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 32px 0 16px; }
    .sort a { display: flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 44px; min-height: 44px; padding: 8px 12px; color: inherit; }
    .sort a[aria-current] { font-weight: bold; text-decoration: none; background: #eee; border-radius: 4px; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; gap: 16px; padding: 8px 0; }
    li form { margin: 0; }
    li button { width: 44px; padding: 0; }
    /* The top padding centers the first line of text on the toggle button. */
    .task { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; padding-top: 10px; }
    .title, .owner { min-width: 0; overflow-wrap: anywhere; }
    .details { min-width: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; }
    .owner:empty { display: none; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    @media (max-width: 700px) {
      body { margin: 24px 16px; }
      .add { flex-direction: column; }
      .add label input { flex: 1; min-width: 0; }
      .owners { width: 100%; }
      .owners th, .owners td { padding-left: 12px; }
      .sort { gap: 4px; }
      .sort span { flex-basis: 100%; }
      .task { flex-direction: column; flex-wrap: nowrap; }
    }
  </style>
</head>
<body>
  <h1>Team tasks</h1>
  <p data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
  <form class="add" method="post" action="/tasks">
    <input name="title" placeholder="New task" required>
    <input name="owner" placeholder="Owner">
    <select name="priority">${options}</select>
    <label>Due <input type="date" name="due"></label>
    <button>Add</button>
  </form>
  ${ownerTable(tasks, today)}
  <nav class="sort" aria-label="Sort tasks"><span>Sort by</span>${sorts}</nav>
  <ul>${sortTasks(tasks, sort).map(row).join('')}</ul>
</body>
</html>`;
}

module.exports = { renderPage };
