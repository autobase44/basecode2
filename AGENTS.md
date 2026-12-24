# Base44 dev environment

Minimal Node.js HTTP server (`server.js`), no dependencies, no database, no external services.

## Run
`docker compose -f docker-compose.base44.yml up -d` — serves on host port 3000.

## Notes
- No live-reload dev server; `server.js` changes require `reload_preview` (or `docker compose restart web`) to take effect.
- `GET /` → home page with heading "Base Code E2E"; `GET /about` → what the site is; `GET /status` → server uptime since process start; `GET /health` → `{"status":"ok"}`. Every HTML page renders the shared nav bar; unknown paths return 404.
- Tests: `node --test` (`npm test`), i.e. `docker compose ... exec -T web node --test`. They start the server in-process on an ephemeral port, so they don't touch the running one.
- No secrets or environment variables required.
