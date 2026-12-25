# CSV export

A CSV export would be a new route in `server.js` (e.g. `GET /export.csv`) that replies with `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="export.csv"`, writing one header row plus one row per record — this app has no stored records today, so it would first need a data source.
