const { PRIORITY_LABELS, sortTasks, summary } = require('./tasks');

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Owners get a small initial badge; the tone is derived from the name so it stays stable.
const AVATAR_TONES = 6;
const initials = (name) => String(name).trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const tone = (name) => {
  let sum = 0;
  for (const char of String(name).toLowerCase()) sum += char.codePointAt(0);
  return sum % AVATAR_TONES;
};

function row(task) {
  const owner = String(task.owner || '').trim();
  return `<li class="task${task.done ? ' done' : ''}" data-priority="${task.priority}">
      <form method="post" action="/tasks/${task.id}/toggle" class="toggle-form"><button class="toggle" aria-label="Toggle ${escape(task.title)}" aria-pressed="${task.done}"><span aria-hidden="true">✓</span></button></form>
      <div class="task-body">
        <span class="title">${escape(task.title)}</span>
        <span class="meta">${owner ? `<span class="owner"><span class="avatar a${tone(owner)}" aria-hidden="true">${escape(initials(owner))}</span>${escape(owner)}</span>` : ''}<span class="priority p${task.priority}">${PRIORITY_LABELS[task.priority]}</span></span>
      </div>
    </li>`;
}

function renderPage(tasks) {
  const counts = summary(tasks);
  const percent = counts.total ? Math.round((counts.done / counts.total) * 100) : 0;
  const options = Object.keys(PRIORITY_LABELS).reverse()
    .map((value) => `<option value="${value}"${value === '3' ? ' selected' : ''}>${PRIORITY_LABELS[value]}</option>`).join('');
  const progress = counts.total
    ? `<div class="progress" role="progressbar" aria-label="Tasks done" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}"><span style="width: ${percent}%"></span></div>`
    : '';
  const list = tasks.length
    ? sortTasks(tasks).map(row).join('')
    : '<li class="empty">Nothing here yet — add your first task above.</li>';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Team tasks</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f2f3f8;
      --glow: #dfe2ff;
      --surface: #ffffff;
      --surface-soft: #f7f8fc;
      --ink: #15171e;
      --ink-soft: #5b6273;
      --ink-faint: #939aab;
      --line: #e6e8f0;
      --line-strong: #d4d8e4;
      --accent: #4f46e5;
      --accent-strong: #4338ca;
      --accent-soft: #eef0ff;
      --on-accent: #ffffff;
      --ring: 0 0 0 3px rgba(79, 70, 229, .22);
      --shadow: 0 1px 2px rgba(17, 20, 30, .05), 0 24px 48px -28px rgba(17, 20, 30, .38);
      --p5: #c0271f; --p5-bg: #fdeceb;
      --p4: #a8620a; --p4-bg: #fdf2e0;
      --p3: #2358c9; --p3-bg: #eaf0fe;
      --p2: #0d6b60; --p2-bg: #e4f5f2;
      --p1: #636b7c; --p1-bg: #eef0f5;
      --av0: #4338ca; --av0-bg: #e8e8ff;
      --av1: #0f766e; --av1-bg: #e0f4f0;
      --av2: #b45309; --av2-bg: #fdf0dc;
      --av3: #9d174d; --av3-bg: #fde8f1;
      --av4: #1d4ed8; --av4-bg: #e6eefe;
      --av5: #4d5b76; --av5-bg: #eceff5;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0d0f14;
        --glow: #1a1e3a;
        --surface: #16191f;
        --surface-soft: #1b1f27;
        --ink: #eef0f6;
        --ink-soft: #a5acbd;
        --ink-faint: #79808f;
        --line: #262b35;
        --line-strong: #343b48;
        --accent: #8f8cf9;
        --accent-strong: #a8a5ff;
        --accent-soft: #23263d;
        --on-accent: #14151c;
        --ring: 0 0 0 3px rgba(143, 140, 249, .28);
        --shadow: 0 1px 2px rgba(0, 0, 0, .5), 0 24px 48px -28px rgba(0, 0, 0, .9);
        --p5: #fca5a5; --p5-bg: #3a1d20;
        --p4: #f3c07b; --p4-bg: #3a2b18;
        --p3: #a9c3ff; --p3-bg: #1b2a49;
        --p2: #7fdbcb; --p2-bg: #153431;
        --p1: #b9c3d6; --p1-bg: #262b35;
        --av0: #b3b0ff; --av0-bg: #262a4d;
        --av1: #7fdbcb; --av1-bg: #153431;
        --av2: #f3c07b; --av2-bg: #3a2b18;
        --av3: #f9a8cd; --av3-bg: #3d1d2c;
        --av4: #a9c3ff; --av4-bg: #1b2a49;
        --av5: #b9c3d6; --av5-bg: #262b35;
      }
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      padding: 56px 20px 72px;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 16px;
      line-height: 1.5;
      color: var(--ink);
      background-color: var(--bg);
      background-image: radial-gradient(820px 420px at 50% -8%, var(--glow), transparent 72%);
      -webkit-font-smoothing: antialiased;
    }
    .card {
      max-width: 720px;
      margin: 0 auto;
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 20px;
      box-shadow: var(--shadow);
      overflow: hidden;
    }
    .head { padding: 26px 28px 22px; border-bottom: 1px solid var(--line); }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
    h1 { margin: 0; font-size: 22px; font-weight: 650; letter-spacing: -.02em; }
    .summary { margin: 6px 0 0; font-size: 13.5px; color: var(--ink-soft); font-variant-numeric: tabular-nums; }
    .progress { margin-top: 16px; height: 6px; border-radius: 99px; background: var(--line); overflow: hidden; }
    .progress span { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent-strong)); transition: width .3s ease; }
    .composer {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 148px 132px auto;
      gap: 10px;
      padding: 18px 28px;
      background: var(--surface-soft);
      border-bottom: 1px solid var(--line);
    }
    .field { display: flex; min-width: 0; }
    input, select, button { font: inherit; }
    input, select {
      width: 100%;
      height: 42px;
      padding: 0 13px;
      color: var(--ink);
      background: var(--surface);
      border: 1px solid var(--line-strong);
      border-radius: 10px;
      font-size: 14.5px;
      transition: border-color .15s ease, box-shadow .15s ease;
    }
    input::placeholder { color: var(--ink-faint); }
    input:focus, select:focus { outline: none; border-color: var(--accent); box-shadow: var(--ring); }
    select {
      appearance: none;
      padding-right: 34px;
      background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5l5-5' fill='none' stroke='%23939aab' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 12px center;
      background-size: 11px;
      cursor: pointer;
    }
    .add {
      height: 42px;
      padding: 0 20px;
      border: 0;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      color: var(--on-accent);
      background: var(--accent);
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(20, 22, 34, .18);
      transition: background .15s ease, transform .1s ease, box-shadow .15s ease;
    }
    .add:hover { background: var(--accent-strong); }
    .add:active { transform: translateY(1px); box-shadow: none; }
    .add:focus-visible { outline: none; box-shadow: var(--ring); }
    .list { list-style: none; margin: 0; padding: 6px 0; }
    .task {
      position: relative;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 13px;
      align-items: start;
      padding: 13px 28px 13px 28px;
      transition: background .15s ease;
    }
    .task + .task { border-top: 1px solid var(--line); }
    .task::before {
      content: "";
      position: absolute;
      left: 0;
      top: 12px;
      bottom: 12px;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: var(--bar, transparent);
    }
    .task[data-priority="5"] { --bar: var(--p5); }
    .task[data-priority="4"] { --bar: var(--p4); }
    .task[data-priority="3"] { --bar: var(--p3); }
    .task[data-priority="2"] { --bar: var(--p2); }
    .task[data-priority="1"] { --bar: var(--p1); }
    .task.done { --bar: var(--line-strong); }
    .task:hover { background: var(--surface-soft); }
    .toggle-form { margin: 0; display: flex; }
    .toggle {
      position: relative;
      width: 25px;
      height: 25px;
      margin-top: 1px;
      padding: 0;
      display: grid;
      place-items: center;
      border: 1.5px solid var(--line-strong);
      border-radius: 50%;
      background: var(--surface);
      color: transparent;
      font-size: 12px;
      line-height: 1;
      cursor: pointer;
      transition: border-color .15s ease, background .15s ease, color .15s ease, transform .1s ease;
    }
    .toggle::after { content: ""; position: absolute; inset: -10px; border-radius: 50%; }
    .toggle:hover { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
    .toggle:active { transform: scale(.92); }
    .toggle:focus-visible { outline: none; border-color: var(--accent); box-shadow: var(--ring); }
    .done .toggle { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
    .task-body { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .title { font-size: 15px; font-weight: 500; overflow-wrap: anywhere; }
    .done .title { color: var(--ink-faint); text-decoration: line-through; text-decoration-thickness: 1px; text-decoration-color: var(--line-strong); }
    .meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .owner { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--ink-soft); }
    .avatar {
      width: 18px;
      height: 18px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: .02em;
      background: var(--av-bg);
      color: var(--av);
    }
    .a0 { --av: var(--av0); --av-bg: var(--av0-bg); }
    .a1 { --av: var(--av1); --av-bg: var(--av1-bg); }
    .a2 { --av: var(--av2); --av-bg: var(--av2-bg); }
    .a3 { --av: var(--av3); --av-bg: var(--av3-bg); }
    .a4 { --av: var(--av4); --av-bg: var(--av4-bg); }
    .a5 { --av: var(--av5); --av-bg: var(--av5-bg); }
    .priority {
      padding: 2px 8px;
      border-radius: 99px;
      font-size: 10.5px;
      font-weight: 650;
      letter-spacing: .05em;
      text-transform: uppercase;
      background: var(--p-bg);
      color: var(--p);
    }
    .p5 { --p: var(--p5); --p-bg: var(--p5-bg); }
    .p4 { --p: var(--p4); --p-bg: var(--p4-bg); }
    .p3 { --p: var(--p3); --p-bg: var(--p3-bg); }
    .p2 { --p: var(--p2); --p-bg: var(--p2-bg); }
    .p1 { --p: var(--p1); --p-bg: var(--p1-bg); }
    .done .meta { opacity: .72; }
    .empty { padding: 40px 28px 44px; text-align: center; font-size: 14px; color: var(--ink-faint); }
    @media (max-width: 620px) {
      body { padding: 24px 14px 48px; }
      .card { border-radius: 16px; }
      .head { padding: 20px 20px 18px; }
      h1 { font-size: 20px; }
      .composer { grid-template-columns: 1fr 1fr; padding: 16px 20px; }
      .composer .grow, .composer .add { grid-column: 1 / -1; }
      .task { padding: 13px 20px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; }
    }
  </style>
</head>
<body>
  <main class="card">
    <header class="head">
      <h1>Team tasks</h1>
      <p class="summary" data-testid="summary">${counts.done} of ${counts.total} done, ${counts.open} open</p>
      ${progress}
    </header>
    <form class="composer" method="post" action="/tasks">
      <div class="field grow">
        <label class="sr-only" for="title">New task</label>
        <input id="title" name="title" placeholder="What needs doing?" required autofocus autocomplete="off">
      </div>
      <div class="field">
        <label class="sr-only" for="owner">Owner</label>
        <input id="owner" name="owner" placeholder="Owner" autocomplete="off">
      </div>
      <div class="field">
        <label class="sr-only" for="priority">Priority</label>
        <select id="priority" name="priority">${options}</select>
      </div>
      <button class="add" type="submit">Add</button>
    </form>
    <ul class="list">${list}</ul>
  </main>
</body>
</html>`;
}

module.exports = { renderPage };
