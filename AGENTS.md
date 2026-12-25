# Minimal Vite app

A Vite + React Router 7 app (`BrowserRouter`) with no dependencies beyond React.
The dev server listens on port 3000.

- Dev server: `npm install && npm run dev` (or the shared Base44 compose config,
  which runs `npm ci` and then Vite on port 3000). Source edits hot-reload.
- Routes: `/` (links), `/items/:id` → `<h1>Item {id}</h1>`, `/docs` →
  `<h2 id="install">Install</h2>`. Routes live in `src/App.jsx`, the router in
  `src/main.jsx`.
- No test suite is configured; verify by loading the routes.
