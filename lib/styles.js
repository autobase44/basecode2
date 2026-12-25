module.exports = `
    body { font-family: system-ui, sans-serif; margin: 40px; color: #222; }
    form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 6px 8px; border-left: 4px solid transparent; }
    li form { margin: 0; }
    .title { overflow-wrap: anywhere; }
    .done .title { text-decoration: line-through; }
    .p5 { color: red; }
    .overdue { background: #fdecea; border-left-color: #b3261e; }
    .overdue .due { color: #b3261e; font-weight: 600; }
    .notice { background: #f0f0f0; padding: 8px 12px; }
    @media (max-width: 600px) { body { margin: 16px; } }
  `;
