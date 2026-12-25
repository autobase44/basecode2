const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const PRIORITY_CLASS = { 5: 'urgent', 4: 'high', 3: 'normal', 2: 'low', 1: 'someday' };

function row(task) {
  const owner = String(task.owner || '').trim();
  return `<li class="task${task.done ? ' done' : ''}">
      <form class="toggle" method="post" action="/tasks/${task.id}/toggle"><button type="submit" aria-label="Toggle ${escape(task.title)}"><span class="box" aria-hidden="true"></span></button></form>
      <div class="task-body">
        <span class="task-title">${escape(task.title)}</span>
        <span class="meta">
          ${owner ? `<span class="owner"><span class="avatar" aria-hidden="true">${escape(owner.charAt(0).toUpperCase())}</span>${escape(owner)}</span>` : '<span class="owner unassigned">Unassigned</span>'}
          <span class="pill ${PRIORITY_CLASS[task.priority]}">${PRIORITY_LABELS[task.priority]}</span>
        </span>
      </div>
    </li>`;
}

function renderPage(tasks) {
  const counts = summary(tasks);
  const percent = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const list = sortTasks(tasks);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    :root {
      --bg: #f5f6f8;
      --surface: #ffffff;
      --ink: #101828;
      --ink-soft: #667085;
      --line: #e4e7ec;
      --accent: #4f46e5;
      --accent-soft: #eef2ff;
      --shadow: 0 1px 2px rgba(16, 24, 40, .05);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(900px 480px at 50% -160px, #e9eafc 0%, rgba(233, 234, 252, 0) 70%), var(--bg);
      color: var(--ink);
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      line-height: 1.5;
    }
    .shell { max-width: 700px; margin: 0 auto; padding: 56px 20px 72px; }

    header { margin-bottom: 22px; }
    .eyebrow {
      margin: 0;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: .09em;
      text-transform: uppercase;
      color: var(--accent);
    }
    h1 { margin: 8px 0 0; font-size: clamp(27px, 4.4vw, 34px); font-weight: 650; letter-spacing: -.022em; line-height: 1.15; }
    .lede { margin: 8px 0 0; color: var(--ink-soft); font-size: 14.5px; }

    .card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 16px;
      box-shadow: var(--shadow);
    }

    .progress { padding: 16px 18px; margin-bottom: 14px; }
    .progress-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
    .summary { margin: 0; font-size: 14px; font-weight: 500; color: var(--ink); }
    .percent { font-size: 12.5px; font-weight: 600; color: var(--ink-soft); font-variant-numeric: tabular-nums; }
    .bar { margin-top: 10px; height: 6px; border-radius: 999px; background: #eceef2; overflow: hidden; }
    .bar span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #6366f1, #4f46e5); transition: width .25s ease; }

    .composer { padding: 18px; margin-bottom: 26px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .field.wide { grid-column: 1 / -1; }
    .field > span { font-size: 12px; font-weight: 600; color: var(--ink-soft); letter-spacing: .01em; }
    input, select {
      width: 100%;
      min-width: 0;
      font: inherit;
      font-size: 14.5px;
      color: var(--ink);
      background: #fbfbfc;
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 12px;
      transition: border-color .15s, box-shadow .15s, background .15s;
    }
    input::placeholder { color: #98a2b3; }
    input:hover, select:hover { border-color: #cfd4dc; }
    input:focus, select:focus {
      outline: none;
      background: #fff;
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(79, 70, 229, .14);
    }
    select { appearance: none; background-image: linear-gradient(45deg, transparent 50%, #667085 50%), linear-gradient(135deg, #667085 50%, transparent 50%); background-position: calc(100% - 18px) 52%, calc(100% - 13px) 52%; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; padding-right: 34px; }
    .submit {
      grid-column: 1 / -1;
      font: inherit;
      font-size: 14.5px;
      font-weight: 600;
      color: #fff;
      background: var(--accent);
      border: 0;
      border-radius: 10px;
      padding: 11px 18px;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(16, 24, 40, .12);
      transition: background .15s, transform .1s, box-shadow .15s;
    }
    .submit:hover { background: #4338ca; box-shadow: 0 4px 12px rgba(79, 70, 229, .28); }
    .submit:active { transform: translateY(1px); }
    .submit:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(79, 70, 229, .3); }

    .list-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 0 2px 10px; }
    .list-head h2 { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .09em; text-transform: uppercase; color: var(--ink-soft); }
    .list-head span { font-size: 12px; color: #98a2b3; }

    ul.tasks { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .task {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 13px 16px;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 14px;
      box-shadow: var(--shadow);
      transition: border-color .15s, box-shadow .15s, background .15s;
    }
    .task:hover { border-color: #d3d8e0; box-shadow: 0 4px 14px rgba(16, 24, 40, .07); }
    .toggle { margin: 0; flex: none; }
    .toggle button {
      display: grid;
      place-items: center;
      width: 26px;
      height: 26px;
      padding: 0;
      margin-top: 1px;
      background: #fff;
      border: 1.5px solid #c8ced8;
      border-radius: 50%;
      cursor: pointer;
      transition: border-color .15s, background .15s, box-shadow .15s;
    }
    .toggle button:hover { border-color: var(--accent); background: var(--accent-soft); }
    .toggle button:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(79, 70, 229, .25); }
    .toggle .box { width: 9px; height: 9px; border-radius: 2px; background: transparent; transition: background .15s; }
    .done .toggle button { background: var(--accent); border-color: var(--accent); }
    .done .toggle button:hover { background: #4338ca; border-color: #4338ca; }
    .done .toggle .box {
      width: 6px;
      height: 11px;
      border: 2px solid #fff;
      border-top: 0;
      border-left: 0;
      border-radius: 0;
      background: transparent;
      transform: rotate(42deg) translate(-1px, -1px);
    }

    .task-body { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }
    .task-title { font-size: 15px; font-weight: 500; letter-spacing: -.005em; overflow-wrap: anywhere; }
    .done .task-title { color: var(--ink-soft); text-decoration: line-through; text-decoration-color: #c8ced8; text-decoration-thickness: 1.5px; }
    .done { background: #fcfcfd; }
    .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .owner { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink-soft); }
    .owner.unassigned { color: #98a2b3; font-style: italic; }
    .avatar {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #eceef3;
      color: #475467;
      font-size: 10px;
      font-weight: 600;
      flex: none;
    }
    .done .avatar { background: #f2f4f7; color: #98a2b3; }
    .pill {
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1;
      padding: 4px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .pill.urgent { background: #fef3f2; color: #b42318; }
    .pill.high { background: #fffaeb; color: #b54708; }
    .pill.normal { background: #eef2ff; color: #3538cd; }
    .pill.low { background: #ecfdf3; color: #027a48; }
    .pill.someday { background: #f2f4f7; color: #475467; }
    .done .pill { opacity: .7; }

    .empty {
      padding: 34px 20px;
      text-align: center;
      border: 1px dashed #d7dce4;
      border-radius: 14px;
      color: var(--ink-soft);
      font-size: 14px;
      background: rgba(255, 255, 255, .6);
    }
    .empty strong { display: block; color: var(--ink); font-size: 15px; margin-bottom: 4px; }

    footer { margin-top: 26px; display: flex; justify-content: center; }
    footer a { font-size: 12.5px; color: var(--ink-soft); text-decoration: none; padding: 6px 10px; border-radius: 8px; transition: color .15s, background .15s; }
    footer a:hover { color: var(--accent); background: var(--accent-soft); }

    @media (max-width: 480px) {
      .shell { padding: 32px 14px 48px; }
      .composer { grid-template-columns: minmax(0, 1fr); }
      .task { padding: 12px 13px; }
      .list-head span { display: none; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header>
      <p class="eyebrow">Shared list</p>
      <h1>Team tasks</h1>
      <p class="lede">What the team is working on, most urgent first.</p>
    </header>

    <section class="card progress" aria-label="Progress">
      <div class="progress-top">
        <p class="summary" data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
        <span class="percent">${percent}%</span>
      </div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Tasks done"><span style="width: ${percent}%"></span></div>
    </section>

    <form class="card composer" method="post" action="/tasks">
      <label class="field wide">
        <span>Task</span>
        <input name="title" placeholder="What needs doing?" required autofocus>
      </label>
      <label class="field">
        <span>Owner</span>
        <input name="owner" placeholder="Optional">
      </label>
      <label class="field">
        <span>Priority</span>
        <select name="priority">${options}</select>
      </label>
      <button class="submit" type="submit">Add task</button>
    </form>

    <div class="list-head">
      <h2>Tasks</h2>
      <span>${counts.open} open · ${counts.done} done</span>
    </div>
    ${list.length
      ? `<ul class="tasks">${list.map(row).join('')}</ul>`
      : '<p class="empty"><strong>Nothing on the list yet</strong>Add the first task above to get started.</p>'}

    <footer><a href="/digest">Plain-text digest →</a></footer>
  </div>
</body>
</html>`;
}

module.exports = { renderPage };
