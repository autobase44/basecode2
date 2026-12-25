const STYLES = `
    body { font-family: system-ui, sans-serif; margin: 40px auto; max-width: 900px; padding: 0 16px; color: #222; }
    input, select, button { font: inherit; padding: 4px 8px; max-width: 100%; box-sizing: border-box; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; }
    label { display: inline-flex; align-items: center; gap: 6px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px; border-bottom: 1px solid #ddd; }
    li form { margin: 0; }
    .title { flex: 1 1 200px; overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: #b00020; }
    .overdue { background: #fdecea; box-shadow: inset 4px 0 #b00020; }
    .overdue .due { color: #b00020; font-weight: 600; }
    .notice, .error { display: flex; align-items: center; gap: 12px; padding: 8px 12px; margin: 0 0 12px; background: #eef3fb; }
    .notice form { margin: 0; }
    .error { background: #fdecea; color: #b00020; }
  `;

module.exports = { STYLES };
