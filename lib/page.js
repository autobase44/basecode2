const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M1.6 6.3 4.4 9 10.4 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function row(task) {
  const owner = String(task.owner || '').trim();
  const meta = owner
    ? `<span class="owner"><span class="avatar" aria-hidden="true">${escape(owner.charAt(0).toUpperCase())}</span>${escape(owner)}</span>`
    : '<span class="owner is-empty">Unassigned</span>';
  return `<li class="task${task.done ? ' is-done' : ''}">
      <form class="toggle" method="post" action="/tasks/${task.id}/toggle">
        <button type="submit" aria-pressed="${task.done}" aria-label="Mark &quot;${escape(task.title)}&quot; as ${task.done ? 'not done' : 'done'}" title="${task.done ? 'Mark as not done' : 'Mark as done'}">${CHECK}</button>
      </form>
      <div class="body">
        <span class="title">${escape(task.title)}</span>
        ${meta}
      </div>
      <span class="chip p${task.priority}"><span class="dot" aria-hidden="true"></span>${PRIORITY_LABELS[task.priority]}</span>
    </li>`;
}

function renderPage(tasks) {
  const counts = summary(tasks);
  const percent = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const list = counts.total
    ? `<ul class="tasks">${sortTasks(tasks).map(row).join('')}</ul>`
    : '<p class="empty">No tasks yet. Add the first one above.</p>';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>Team tasks</title>
  <style>
    :root {
      --bg: #f4f5f8;
      --surface: #ffffff;
      --border: #e3e6ec;
      --border-strong: #cfd5e1;
      --ink: #0f1728;
      --ink-soft: #344054;
      --muted: #667085;
      --done: #079455;
      --radius: 14px;
      --shadow: 0 1px 2px rgba(16, 24, 40, .05);
      --shadow-lift: 0 8px 20px -8px rgba(16, 24, 40, .18);
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(900px 420px at 50% -8%, #e8eeff 0%, var(--bg) 60%) no-repeat, var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif;
      font-size: 15px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .wrap { max-width: 760px; margin: 0 auto; padding: 48px 24px 72px; }
    .top { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; flex-wrap: wrap; margin-bottom: 24px; }
    .eyebrow { margin: 0 0 6px; font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
    h1 { margin: 0; font-size: 30px; line-height: 1.15; letter-spacing: -.022em; }
    .progress { min-width: 210px; flex: 0 1 240px; }
    .counts { margin: 0 0 8px; font-size: 13px; color: var(--muted); }
    .bar { height: 6px; border-radius: 999px; background: #e6e9f0; overflow: hidden; }
    .bar span { display: block; height: 100%; border-radius: inherit; background: var(--done); transition: width .3s ease; }

    .add {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 168px 132px auto;
      gap: 12px;
      align-items: end;
      padding: 16px;
      margin-bottom: 28px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
    }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .field label { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    input, select {
      width: 100%;
      padding: 10px 12px;
      font: inherit;
      font-size: 14px;
      color: var(--ink);
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      transition: border-color .15s ease, box-shadow .15s ease;
    }
    input::placeholder { color: #98a2b3; }
    input:hover, select:hover { border-color: #b3bdcd; }
    input:focus-visible, select:focus-visible {
      outline: none;
      border-color: #84adff;
      box-shadow: 0 0 0 4px rgba(132, 173, 255, .22);
    }
    select { appearance: none; padding-right: 32px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5' fill='none' stroke='%23667085' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 11px center; background-size: 12px; }
    .primary {
      padding: 10px 18px;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      color: #fff;
      background: var(--ink);
      border: 1px solid var(--ink);
      border-radius: 10px;
      cursor: pointer;
      transition: background .15s ease, transform .1s ease;
    }
    .primary:hover { background: #263449; }
    .primary:active { transform: translateY(1px); }
    .primary:focus-visible { outline: none; box-shadow: 0 0 0 4px rgba(132, 173, 255, .45); }

    .list-head { display: flex; align-items: center; gap: 10px; margin: 0 0 12px; }
    .list-head h2 { margin: 0; font-size: 12px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: var(--muted); }
    .pill { padding: 2px 9px; font-size: 12px; font-weight: 600; color: var(--ink-soft); background: #e9ecf3; border-radius: 999px; }

    .tasks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .task {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 13px 16px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: var(--shadow);
      transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease;
    }
    .task:hover { border-color: var(--border-strong); box-shadow: var(--shadow-lift); transform: translateY(-1px); }
    .task .toggle { margin: 0; display: flex; }
    .task .toggle button {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      padding: 0;
      color: transparent;
      background: var(--surface);
      border: 1.5px solid var(--border-strong);
      border-radius: 50%;
      cursor: pointer;
      transition: background .15s ease, border-color .15s ease, color .15s ease, transform .1s ease;
    }
    .task .toggle button svg { width: 12px; height: 12px; }
    .task .toggle button:hover { border-color: var(--done); color: #9fdfc0; }
    .task .toggle button:active { transform: scale(.94); }
    .task .toggle button:focus-visible { outline: none; box-shadow: 0 0 0 4px rgba(132, 173, 255, .35); }
    .task.is-done .toggle button { background: var(--done); border-color: var(--done); color: #fff; }

    .body { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
    .title { font-weight: 550; word-break: break-word; }
    .owner { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
    .owner.is-empty { color: #98a2b3; }
    .avatar {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      font-size: 10px;
      font-weight: 700;
      color: var(--ink-soft);
      background: #eef1f6;
      border-radius: 50%;
    }
    .is-done .title { color: var(--muted); text-decoration: line-through; text-decoration-thickness: 1px; }
    .is-done .owner { opacity: .7; }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: none;
      padding: 3px 10px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 999px;
      border: 1px solid transparent;
    }
    .chip .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .p5 { color: #b42318; background: #fef3f2; border-color: #fee4e2; }
    .p4 { color: #b54708; background: #fffaeb; border-color: #fef0c7; }
    .p3 { color: #175cd3; background: #eff8ff; border-color: #d1e9ff; }
    .p2 { color: #067647; background: #ecfdf3; border-color: #d1fadf; }
    .p1 { color: #475467; background: #f2f4f7; border-color: #e4e7ec; }
    .is-done .chip { opacity: .65; }

    .empty { margin: 0; padding: 28px; text-align: center; color: var(--muted); background: var(--surface); border: 1px dashed var(--border-strong); border-radius: 12px; }

    @media (max-width: 720px) {
      .wrap { padding: 28px 16px 56px; }
      h1 { font-size: 24px; }
      .top { align-items: stretch; gap: 16px; margin-bottom: 20px; }
      .progress { flex: 1 1 100%; }
      .add { grid-template-columns: 1fr; gap: 10px; padding: 14px; }
      .primary { width: 100%; padding: 11px 18px; }
      .task { gap: 12px; padding: 12px 14px; align-items: flex-start; }
      .task .toggle { padding-top: 2px; }
      .body { gap: 4px; }
      .chip { padding: 2px 8px; }
    }
    @media (prefers-reduced-motion: reduce) {
      * { transition: none !important; }
      .task:hover { transform: none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="top">
      <div>
        <p class="eyebrow">Shared list</p>
        <h1>Team tasks</h1>
      </div>
      <div class="progress">
        <p class="counts" data-testid="summary">${counts.done} of ${counts.total} done &middot; ${counts.open} open</p>
        <div class="bar" role="progressbar" aria-label="Tasks done" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}"><span style="width:${percent}%"></span></div>
      </div>
    </header>
    <form class="add" method="post" action="/tasks">
      <div class="field">
        <label for="title">Task</label>
        <input id="title" name="title" placeholder="What needs doing?" required autocomplete="off">
      </div>
      <div class="field">
        <label for="owner">Owner</label>
        <input id="owner" name="owner" placeholder="Unassigned" autocomplete="off">
      </div>
      <div class="field">
        <label for="priority">Priority</label>
        <select id="priority" name="priority">${options}</select>
      </div>
      <button class="primary" type="submit">Add task</button>
    </form>
    <div class="list-head">
      <h2>Tasks</h2>
      <span class="pill">${counts.open} open</span>
    </div>
    ${list}
  </div>
</body>
</html>`;
}

module.exports = { renderPage };
