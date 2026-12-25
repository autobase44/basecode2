// All styling for the page. Kept apart from the markup so the page stays readable.
const STYLES = `
  :root {
    color-scheme: light dark;
    --bg: #f4f5f8;
    --glow: rgba(79, 70, 229, 0.12);
    --surface: #ffffff;
    --surface-hover: #fafbfd;
    --ink: #16181d;
    --muted: #6b7280;
    --line: #e8eaef;
    --field: #ffffff;
    --field-line: #dcdfe6;
    --accent: #4f46e5;
    --accent-ink: #ffffff;
    --ring: rgba(79, 70, 229, 0.26);
    --shadow: 0 1px 2px rgba(16, 24, 40, 0.04), 0 14px 34px -18px rgba(16, 24, 40, 0.28);
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0f1116;
      --glow: rgba(124, 124, 247, 0.16);
      --surface: #171a21;
      --surface-hover: #1c2029;
      --ink: #eceef3;
      --muted: #9aa3b2;
      --line: #262b35;
      --field: #12151b;
      --field-line: #333947;
      --accent: #8b8bfa;
      --accent-ink: #10111a;
      --ring: rgba(139, 139, 250, 0.3);
      --shadow: 0 1px 2px rgba(0, 0, 0, 0.4), 0 16px 40px -20px rgba(0, 0, 0, 0.8);
    }
  }

  *, *::before, *::after { box-sizing: border-box; }

  body {
    margin: 0;
    min-height: 100vh;
    padding: clamp(28px, 6vw, 64px) clamp(16px, 4vw, 24px) 72px;
    background: radial-gradient(760px 340px at 50% -150px, var(--glow), transparent 70%), var(--bg);
    color: var(--ink);
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 16px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }

  .shell { width: 100%; max-width: 720px; margin: 0 auto; }

  .head { margin-bottom: 24px; }
  .head h1 {
    margin: 0;
    font-size: clamp(1.55rem, 4.5vw, 1.9rem);
    font-weight: 600;
    letter-spacing: -0.022em;
  }
  .summary {
    margin: 6px 0 16px;
    color: var(--muted);
    font-size: 0.95rem;
    font-variant-numeric: tabular-nums;
  }
  .summary strong { color: var(--ink); font-weight: 600; }

  .track {
    height: 6px;
    border-radius: 999px;
    background: var(--line);
    overflow: hidden;
  }
  .track > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width 0.35s ease;
  }

  .composer {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 148px 136px auto;
    gap: 8px;
    padding: 10px;
    margin-bottom: 18px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 16px;
    box-shadow: var(--shadow);
  }

  .field {
    min-width: 0;
    padding: 11px 13px;
    font: inherit;
    font-size: 0.95rem;
    color: var(--ink);
    background: var(--field);
    border: 1px solid var(--field-line);
    border-radius: 10px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .field::placeholder { color: var(--muted); }
  .field:focus,
  .add:focus-visible,
  .toggle button:focus-visible {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--ring);
  }

  .add {
    padding: 11px 20px;
    font: inherit;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--accent-ink);
    background: var(--accent);
    border: 1px solid transparent;
    border-radius: 10px;
    cursor: pointer;
    transition: filter 0.15s ease, transform 0.1s ease;
  }
  .add:hover { filter: brightness(1.08); }
  .add:active { transform: translateY(1px); }

  .tasks {
    list-style: none;
    margin: 0;
    padding: 0;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 16px;
    box-shadow: var(--shadow);
    overflow: hidden;
  }

  .task {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 14px;
    padding: 14px 18px;
    border-top: 1px solid var(--line);
    transition: background 0.15s ease;
  }
  .task:first-child { border-top: 0; }
  .task:hover { background: var(--surface-hover); }

  .task .title { font-weight: 500; overflow-wrap: anywhere; }

  .meta {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    min-width: 0;
  }
  .owner {
    color: var(--muted);
    font-size: 0.875rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .owner:empty { display: none; }

  .toggle { margin: 0; display: flex; }
  .toggle button {
    width: 26px;
    height: 26px;
    padding: 0;
    display: grid;
    place-items: center;
    font-size: 13px;
    line-height: 1;
    color: transparent;
    background: transparent;
    border: 1.5px solid var(--field-line);
    border-radius: 50%;
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
  }
  .toggle button::before { content: "✓"; }
  .toggle button:hover { border-color: var(--accent); color: var(--accent); }

  .done .toggle button {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-ink);
  }
  .done .title {
    color: var(--muted);
    text-decoration: line-through;
    text-decoration-thickness: 1.5px;
  }
  .done .badge { opacity: 0.55; }
  .done .owner { opacity: 0.75; }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 9px 3px 8px;
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.01em;
    white-space: nowrap;
    border-radius: 999px;
  }
  .badge::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
  }
  .p5 { color: #b42318; background: #fee4e2; }
  .p4 { color: #b54708; background: #ffedd5; }
  .p3 { color: #3538cd; background: #e0e7ff; }
  .p2 { color: #067647; background: #dcfce7; }
  .p1 { color: #475467; background: #eef1f4; }

  @media (prefers-color-scheme: dark) {
    .p5 { color: #fda29b; background: rgba(240, 68, 56, 0.16); }
    .p4 { color: #fdb022; background: rgba(247, 144, 9, 0.16); }
    .p3 { color: #a4bcfd; background: rgba(68, 84, 255, 0.2); }
    .p2 { color: #75e0a7; background: rgba(18, 183, 106, 0.16); }
    .p1 { color: #c3c9d4; background: rgba(152, 162, 179, 0.16); }
  }

  .empty {
    margin: 0;
    padding: 36px 18px;
    text-align: center;
    color: var(--muted);
    font-size: 0.95rem;
    background: var(--surface);
    border: 1px dashed var(--field-line);
    border-radius: 16px;
  }

  @media (max-width: 640px) {
    .composer { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .title-field { grid-column: 1 / -1; }
    .add { grid-column: 1 / -1; }
  }

  @media (max-width: 560px) {
    .task {
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas:
        "check title"
        "check meta";
      row-gap: 6px;
      column-gap: 12px;
      align-items: start;
      padding: 14px 16px;
    }
    .toggle { grid-area: check; margin-top: 1px; }
    .task .title { grid-area: title; }
    .meta { grid-area: meta; justify-content: flex-start; }
  }
`;

module.exports = { STYLES };
