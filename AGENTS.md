# Team tasks

A small Node.js server with no dependencies. Tasks live in memory, so a restart brings back the sample tasks.

- Run: `docker compose -f docker-compose.base44.yml up -d` serves port 3000. Code changes need `reload_preview`.
- Test: `npm test`. Every change keeps the tests passing.
- `lib/tasks.js` holds the store and the sorting, `lib/page.js` the page, `lib/digest.js` the plain-text digest at `/digest`.
- `lib/export.js` makes the spreadsheet at `/export.csv`, `lib/done.js` the list of finished tasks at `/done`.
