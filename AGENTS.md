# Base44 dev environment

React 19 + Vite frontend (`index.html`, `src/`). No backend, no database, no external services.

## Run
`docker compose -f docker-compose.base44.yml up -d` — Vite dev server on host port 3000, with hot reload.

## Notes
- Edits under `src/` and `index.html` hot-reload in place. Changes to `vite.config.js` or `package.json` need `docker compose restart web`.
- `GET /` serves the React app (heading "Base Code E2E mxvym3te2654").
- No secrets or environment variables required.
